import type { Metadata } from 'next';
import LegalDocumentLayout, { LegalSection } from '@/components/LegalDocumentLayout';

export const metadata: Metadata = {
  title: 'شروط الاستخدام | تعلّم الإنجليزية (Learn English)',
  description: 'شروط وأحكام استخدام تطبيق تعلّم الإنجليزية Learn English.',
};

const TERMS_SECTIONS: LegalSection[] = [
  {
    title: '1. قبول الشروط',
    paragraphs: [
      'باستخدامك لتطبيق وموقع تعلّم الإنجليزية (Learn English)، فإنك توافق على الالتزام بشروط الاستخدام هذه. التطبيق متاح للاستخدام التعليمي الشخصي.',
    ],
  },
  {
    title: '2. الحسابات ووضع الضيف',
    paragraphs: [
      'يمكنك استخدام التطبيق فوراً كضيف أو تسجيل الدخول بحساب Google لمزامنة تقدمك عبر الأجهزة:',
    ],
    bullets: [
      'أنت مسؤول عن الحفاظ على أمان حسابك في Google وعدم مشاركة جلساتك.',
      'يمكنك ترقية تقدم الضيف الخاص بك إلى حساب Google في أي وقت من صفحة تسجيل الدخول أو الحساب.',
    ],
  },
  {
    title: '3. الاستخدام المقبول والمحتوى',
    paragraphs: [
      'يُحظر إساءة استخدام خدمات التطبيق أو محاولة تعطيل البنية التحتية أو استخدام أدوات آلية لإرسال طلبات مفرطة لخوادم التطبيق.',
      'جميع الدروس، القصص، والتمارين التفاعلية مقدّمة لأغراض التعلّم والممارسة الشخصية.',
    ],
  },
  {
    title: '4. توفر الخدمة والتحديثات',
    paragraphs: [
      'نسعى لإبقاء التطبيق متاحاً ومستقراً دائماً، وقد نقوم بتحديث الدروس أو إضافة ميزات جديدة أو تعديل هذه الشروط مستقبلاً لتحسين التجربة التعليمية.',
    ],
  },
];

export default function TermsOfServicePage() {
  return (
    <LegalDocumentLayout
      badge="Terms of Service · شروط الاستخدام"
      title="شروط الاستخدام — تعلّم الإنجليزية (Learn English)"
      subtitle="القواعد البسيطة التي تنظم استخدام منصة تعلّم الإنجليزية التفاعلية."
      lastUpdated="29 نوفمبر 2026"
      sections={TERMS_SECTIONS}
      englishSummaryTitle="English Terms Summary (Learn English)"
      englishSummaryPoints={[
        'Learn English is an interactive educational web application provided for personal English learning.',
        'Users may learn as guests or sign in with Google to synchronize vocabulary, XP, streaks, and challenge progress.',
        'Abusive automated scraping or attempts to disrupt the service are prohibited.',
        'For questions or support, contact: enghamzakha@gmail.com.',
      ]}
      siblingLink={{ href: '/privacy', label: 'سياسة الخصوصية' }}
    />
  );
}
