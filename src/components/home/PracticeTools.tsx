import { TypingWidget } from '@/components/home/TypingWidget';

export function PracticeTools() {
  return (
    <section className="py-16 sm:py-20 bg-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-12">
          <span className="inline-block text-xs font-bold uppercase tracking-widest text-blue-600 mb-2">
            Exam Skill Test Practice
          </span>
          <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-slate-900 tracking-tight">
            Check Your Exam Typing Speed
          </h2>
          <p className="text-slate-600 mt-2 text-sm sm:text-base">
            Practice timed SSC CGL, CHSL, and RRB NTPC passages with live net WPM, accuracy, and
            keystroke tracking before launching a full mock.
          </p>
        </div>

        <TypingWidget />
      </div>
    </section>
  );
}
