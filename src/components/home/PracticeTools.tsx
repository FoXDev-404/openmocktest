import { DailyQuiz } from '@/components/home/DailyQuiz';
import { TypingWidget } from '@/components/home/TypingWidget';

export function PracticeTools() {
  return (
    <section className="py-16 sm:py-20 bg-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="inline-block text-xs font-bold uppercase tracking-widest text-blue-600 mb-2">
            Interactive Practice Tools
          </span>
          <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-slate-900 tracking-tight">
            Warm Up Right Here in 60 Seconds
          </h2>
          <p className="text-slate-600 mt-2 text-sm sm:text-base">
            Test your daily accuracy with 3 rapid-fire questions or check your live typing speed before
            launching a full mock.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-7 items-stretch">
          <DailyQuiz />
          <TypingWidget />
        </div>
      </div>
    </section>
  );
}
