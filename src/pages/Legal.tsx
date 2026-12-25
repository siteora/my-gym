import { Link, useParams } from 'react-router-dom'
import { LogoMark } from '../components/Logo'
import { useI18n } from '../lib/i18n'

const content = {
  terms: {
    ar: ['الخدمة', 'MY GYM تطبيق خاص بالعضوية المدعوة فقط لإدارة التدريب والتغذية والتقدم. لا يقدم استشارات طبية أو تشخيصًا.', 'الحساب', 'أنت مسؤول عن سرية بيانات الدخول. كل حساب يمر بخطوة تحقق إضافية بعد كلمة المرور: تطبيق مصادقة يُشغَّل عند أول دخول (تحقق بخطوتين كامل مع رموز استرداد)، أو كود يُرسل إلى البريد إن اختاره المستخدم. أي استخدام مخالف قد يؤدي إلى إيقاف الحساب.', 'المحتوى', 'بياناتك ملكك. تحتفظ بحق تصديرها أو طلب حذفها.', 'التغييرات', 'قد نحدّث الشروط، وسيظهر إشعار داخل التطبيق عند التغيير الجوهري.'],
    en: ['Service', 'MY GYM is an invitation-only application for managing training, nutrition and progress. It does not provide medical advice or diagnosis.', 'Account', 'You are responsible for keeping your credentials private. Every account goes through an extra verification step after the password: an authenticator app set up at first sign-in (full two-factor with recovery codes), or an email code if the user chooses it. Misuse may lead to suspension.', 'Content', 'Your data is yours. You may export it or request deletion at any time.', 'Changes', 'We may update these terms and will show an in-app notice for material changes.'],
  },
  privacy: {
    ar: ['ما نجمعه', 'بيانات الحساب، التمارين، التغذية، القياسات، والتفضيلات التي تدخلها بنفسك.', 'الخصوصية افتراضيًا', 'كل سجل مرتبط بحسابك ومحمي بسياسات وصول على مستوى الصفوف. لا يستطيع عضو رؤية بيانات عضو آخر.', 'وصول الإدارة', 'تصل الإدارة إلى بيانات الأعضاء لأغراض التشغيل فقط، وكل وصول حساس يُسجَّل في سجل العمليات.', 'موافقة الذكاء الاصطناعي', 'تخصيص الذكاء الاصطناعي معطّل حتى تمنح الموافقة الصريحة، ويمكنك سحبها في أي وقت.', 'حقوقك', 'التصدير، الحذف، وسحب الموافقة متاحة من صفحة الإعدادات.'],
    en: ['What we collect', 'Account details, workouts, nutrition, measurements and preferences you enter yourself.', 'Private by default', 'Every record is tied to your account and protected by row-level access rules. A member cannot see another member’s data.', 'Admin access', 'Admins access member data for operations only, and every sensitive access is recorded in the audit log.', 'AI consent', 'AI personalization stays off until you grant explicit consent, and you can withdraw it at any time.', 'Your rights', 'Export, deletion and consent withdrawal are available from Settings.'],
  },
  cookies: {
    ar: ['الكوكيز الأساسية', 'نستخدم تخزينًا محليًا لحفظ جلسة الدخول المأمونة وتفضيل اللغة فقط.', 'كوكيز غير أساسية', 'لا نستخدم حاليًا أي كوكيز تحليلات أو إعلانات. عند إضافتها ستُطلب موافقة منفصلة.'],
    en: ['Essential storage', 'We use local storage only to keep your secure session and your language preference.', 'Non-essential cookies', 'No analytics or advertising cookies are used today. If added, separate consent will be requested.'],
  },
}

export default function Legal() {
  const { kind } = useParams<{ kind: string }>()
  const { t, lang } = useI18n()
  const key = (kind === 'privacy' || kind === 'cookies' ? kind : 'terms') as keyof typeof content
  const title = key === 'terms' ? t('legal.terms') : key === 'privacy' ? t('legal.privacy') : t('legal.cookies')
  const rows = content[key][lang]

  return (
    <div className="mx-auto max-w-3xl px-5 py-10">
      <Link to="/" className="mb-8 inline-flex items-center gap-2 text-xs text-chrome-muted hover:text-chrome">
        <LogoMark size={22} glow={false} /> MY GYM
      </Link>
      <h1 className="font-display text-3xl font-700 text-chrome">{title}</h1>
      <p className="mt-2 text-[11px] text-amber-300/80">{t('legal.draft')}</p>
      <div className="mt-8 space-y-6">
        {Array.from({ length: rows.length / 2 }).map((_, i) => (
          <section key={i}>
            <h2 className="font-display text-base font-600 text-chrome">{rows[i * 2]}</h2>
            <p className="mt-2 text-sm leading-relaxed text-chrome-muted">{rows[i * 2 + 1]}</p>
          </section>
        ))}
      </div>
      <div className="mt-10 flex gap-4 text-xs text-chrome-faint">
        <Link to="/legal/terms" className="hover:text-chrome">{t('legal.terms')}</Link>
        <Link to="/legal/privacy" className="hover:text-chrome">{t('legal.privacy')}</Link>
        <Link to="/legal/cookies" className="hover:text-chrome">{t('legal.cookies')}</Link>
      </div>
    </div>
  )
}
