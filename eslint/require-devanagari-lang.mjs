const DEVANAGARI_RE = /[\u0900-\u097F]/;

const APPROVED_BILINGUAL_HELPERS = new Set(['BilingualText', 'LangToggle']);
const PAGE_HI_IDENTIFIERS = new Set(['hi', 'hindi', 'isHi']);
const PAGE_LANG_IDENTIFIERS = new Set(['lang', 'pageLang', 'statusLang', 'activeLang']);

function getJsxElementName(openingElement) {
  const name = openingElement?.name;
  if (!name) return null;
  if (name.type === 'JSXIdentifier') return name.name;
  if (name.type === 'JSXMemberExpression') return name.property?.name ?? null;
  return null;
}

function hasLangAttribute(openingElement) {
  return Boolean(
    openingElement?.attributes?.some(
      (attr) => attr.type === 'JSXAttribute' && attr.name?.name === 'lang',
    ),
  );
}

/**
 * Classifies whether a conditional test is a page-level Hindi or English check.
 * Returns 'hi' if truthy means Hindi page mode, 'en' if truthy means English page mode,
 * or null if not a page-level language guard (e.g. loop variables like `language` or `l`).
 */
function classifyPageLangTest(test) {
  if (!test) return null;

  if (test.type === 'Identifier' && PAGE_HI_IDENTIFIERS.has(test.name)) {
    return 'hi';
  }

  if (test.type === 'UnaryExpression' && test.operator === '!') {
    const inner = classifyPageLangTest(test.argument);
    if (inner === 'hi') return 'en';
    if (inner === 'en') return 'hi';
    return null;
  }

  if (test.type === 'BinaryExpression') {
    const { operator, left, right } = test;
    const isEq = operator === '===' || operator === '==';
    const isNeq = operator === '!==' || operator === '!=';
    if (!isEq && !isNeq) return null;

    let ident = null;
    let literal = null;
    if (left.type === 'Identifier' && right.type === 'Literal' && typeof right.value === 'string') {
      ident = left.name;
      literal = right.value;
    } else if (right.type === 'Identifier' && left.type === 'Literal' && typeof left.value === 'string') {
      ident = right.name;
      literal = left.value;
    }

    if (!ident || !PAGE_LANG_IDENTIFIERS.has(ident)) return null;
    if (literal === 'hi') return isEq ? 'hi' : 'en';
    if (literal === 'en') return isEq ? 'en' : 'hi';
  }

  if (test.type === 'LogicalExpression' && test.operator === '&&') {
    return classifyPageLangTest(test.left) ?? classifyPageLangTest(test.right);
  }

  return null;
}

/**
 * Checks whether `node` is already protected by:
 * - an enclosing JSX element with a `lang` attribute
 * - an approved bilingual helper (<BilingualText>, <LangToggle>)
 * - a native <option> element (HTML forbids child <span> inside <option>)
 * - a page-level Hindi conditional branch (e.g. `hi ? ... : ...` or `lang === 'hi' ? ... : ...`)
 */
function isProtectedDevanagariContext(node) {
  let current = node;
  while (current && current.parent) {
    const parent = current.parent;

    if (parent.type === 'JSXElement') {
      const opening = parent.openingElement;
      const tagName = getJsxElementName(opening);
      if (hasLangAttribute(opening)) return true;
      if (tagName && APPROVED_BILINGUAL_HELPERS.has(tagName)) return true;
      if (tagName === 'option') return true;
    }

    if (parent.type === 'ConditionalExpression') {
      const mode = classifyPageLangTest(parent.test);
      if (mode === 'hi' && current === parent.consequent) return true;
      if (mode === 'en' && current === parent.alternate) return true;
    }

    if (parent.type === 'LogicalExpression' && parent.operator === '&&') {
      const mode = classifyPageLangTest(parent.left);
      if (mode === 'hi' && current === parent.right) return true;
    }

    current = parent;
  }

  return false;
}

function getDevanagariValue(node) {
  if (node.type === 'Literal' && typeof node.value === 'string') {
    return DEVANAGARI_RE.test(node.value) ? node.value : null;
  }
  if (node.type === 'TemplateLiteral') {
    const combined = node.quasis.map((q) => q.value.cooked ?? q.value.raw).join('');
    return DEVANAGARI_RE.test(combined) ? combined : null;
  }
  return null;
}

/**
 * Walks rendered expressions inside a JSXExpressionContainer without descending into
 * function bodies, JSX attributes, or CallExpression arguments (such as `.replace(...)`).
 */
function collectRenderedDevanagariLiterals(expr, results) {
  if (!expr) return;

  const value = getDevanagariValue(expr);
  if (value !== null) {
    results.push(expr);
    return;
  }

  switch (expr.type) {
    case 'ConditionalExpression':
      collectRenderedDevanagariLiterals(expr.consequent, results);
      collectRenderedDevanagariLiterals(expr.alternate, results);
      break;
    case 'LogicalExpression':
      collectRenderedDevanagariLiterals(expr.left, results);
      collectRenderedDevanagariLiterals(expr.right, results);
      break;
    case 'BinaryExpression':
      if (expr.operator === '+') {
        collectRenderedDevanagariLiterals(expr.left, results);
        collectRenderedDevanagariLiterals(expr.right, results);
      }
      break;
    case 'TSAsExpression':
    case 'TSSatisfiesExpression':
    case 'TSNonNullExpression':
    case 'ParenthesizedExpression':
      collectRenderedDevanagariLiterals(expr.expression, results);
      break;
    default:
      break;
  }
}

export const requireDevanagariLangRule = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Require Devanagari JSX text/literals to be enclosed in a lang attribute, BilingualText/LangToggle helper, or page-level Hindi branch (WCAG 2.2 SC 3.1.2 / H58).',
    },
    schema: [],
    messages: {
      missingLang:
        'Devanagari text in JSX must be wrapped in an element with a `lang` attribute or rendered via `<BilingualText>` / `<LangToggle>` (WCAG 2.2 SC 3.1.2).',
    },
  },
  create(context) {
    return {
      JSXText(node) {
        if (!DEVANAGARI_RE.test(node.value)) return;
        if (isProtectedDevanagariContext(node)) return;
        context.report({ node, messageId: 'missingLang' });
      },
      JSXExpressionContainer(node) {
        if (node.parent?.type === 'JSXAttribute') return;
        const literals = [];
        collectRenderedDevanagariLiterals(node.expression, literals);
        for (const lit of literals) {
          if (!isProtectedDevanagariContext(lit)) {
            context.report({ node: lit, messageId: 'missingLang' });
          }
        }
      },
    };
  },
};

export const bilingualEslintPlugin = {
  rules: {
    'require-devanagari-lang': requireDevanagariLangRule,
  },
};
