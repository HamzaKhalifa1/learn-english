import type { Metadata } from 'next';
import LegalDocumentLayout, { LegalSection } from '@/components/LegalDocumentLayout';

export const metadata: Metadata = {
  title: 'سياسة الخصوصية | تعلّم الإنجليزية (Learn English)',
  description:
    'سياسة الخصوصية وحماية البيانات في تطبيق تعلّم الإنجليزية Learn English وكيفية استخدام تسجيل الدخول عبر Google.',
};

const PRIVACY_SECTIONS: LegalSection[] = [
  {
    title: '1. المعلومات التي نجمعها',
    paragraphs: [
      'يهدف تطبيق تعلّم الإنجليزية (Learn English) إلى مساعدتك على تعلّم اللغة الإنجليزية ومزامنة تقدمك بأمان. تقتصر المعلومات التي نجمعها على ما يلي:',
    ],
    bullets: [
      'بيانات الحساب عند تسجيل الدخول عبر Google: الاسم، البريد الإلكتروني، معرّف Google الفريد، وصورة الملف الشخصي (عبر الصلاحيات الأساسية openid و email و profile فقط).',
      'بيانات التقدّم التعليمي: مستوى تحديد المستوى (A1–C2)، نقاط XP، سلسلة الأيام اليومية، الكلمات المتعلّمة والمراجعة، وإنجازات التحديات.',
      'معرّف الضيف المؤقت: عند استخدام التطبيق بدون تسجيل دخول عبر Google، نستخدم معرّف جلسة لحفظ تقدمك على جهازك.',
    ],
  },
  {
    title: '2. كيفية استخدام البيانات',
    paragraphs: [
      'نستخدم البيانات المذكورة فقط لتشغيل ميزات التطبيق التعليمية، وعلى وجه التحديد:',
    ],
    bullets: [
      'إنشاء حسابك السحابي ومزامنة تقدمك التعليمي بين الهاتف والكمبيوتر.',
      'تخصيص الدروس والمراجعات المتباعدة بناءً على مستواك ونشاطك.',
      'حفظ إحصائيات التعلم والتحديات اليومية والشارات المكتسبة.',
    ],
  },
  {
    title: '3. مشاركة البيانات وحمايتها',
    paragraphs: [
      'نحن نحترم خصوصيتك بشكل كامل: لا نقوم ببيع بياناتك الشخصية أو تأجيرها أو مشاركتها مع أي شركات إعلانات أو أطراف ثالثة لأغراض تسويقية.',
      'تُحفظ الجلسات عبر ملفات تعريف ارتباط آمنة (HttpOnly cookies)، وتُخزّن بيانات التقدّم في قاعدة بيانات محمية.',
    ],
  },
  {
    title: '4. الالتزام بسياسة بيانات مستخدمي Google',
    paragraphs: [
      'يتوافق استخدامنا للمعلومات الواردة من واجهات Google OAuth مع سياسة بيانات مستخدمي خدمات Google API، بما في ذلك متطلبات الاستخدام المحدود (Limited Use)؛ حيث تُستخدم البيانات حصرياً للمصادقة ومزامنة حسابك داخل التطبيق.',
    ],
  },
  {
    title: '5. التحكم في بياناتك وحذف الحساب',
    paragraphs: [
      'يمكنك في أي وقت تسجيل الخروج، أو إلغاء ربط التطبيق من إعدادات حسابك في Google، أو طلب حذف حسابك وبياناتك بالكامل عبر مراسلتنا على البريد الإلكتروني الموضح أدناه.',
    ],
  },
];

export default function PrivacyPolicyPage() {
  return (
    <LegalDocumentLayout
      badge="Privacy Policy · سياسة الخصوصية"
      title="سياسة الخصوصية — تعلّم الإنجليزية (Learn English)"
      subtitle="نوضح هنا بشكل شفاف كيف يتعامل تطبيق Learn English مع بيانات حسابك وتقدّمك التعليمي عند استخدام المنصة أو تسجيل الدخول عبر Google."
      lastUpdated="29 نوفمبر 2026"
      sections={PRIVACY_SECTIONS}
      englishSummaryTitle="English Privacy Summary (Learn English)"
      englishSummaryPoints={[
        'Learn English uses Google Sign-In solely with basic non-sensitive scopes (openid, email, profile) to authenticate users and sync learning progress across devices.',
        'We collect only your name, email address, Google profile picture URL, and in-app study progress (vocabulary mastery, XP, streaks, placement level, and challenges).',
        'We never sell, rent, or share user data with third-party advertisers. Use of Google user data strictly complies with the Google API Services User Data Policy (Limited Use).',
        'To request data deletion or ask privacy questions, contact: enghamzakha@gmail.com.',
      ]}
      siblingLink={{ href: '/terms', label: 'شروط الاستخدام' }}
    />
  );
}
