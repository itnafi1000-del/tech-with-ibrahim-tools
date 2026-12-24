import { useCallback, useMemo, useState } from 'react';
import { Download, FileText, RotateCcw, Store } from 'lucide-react';
import { PrintPortal } from '../../components/PrintPortal';
import { useShop } from '../../context/ShopContext';
import { usePrivacyWipe } from '../../lib/storage';
import type { ShopBrandingProfile } from '../../types/shop';
import { downloadBlob } from '../image/image-utils';

type TemplateId =
  | 'job-application'
  | 'leave-letter'
  | 'character-certificate'
  | 'income-certificate'
  | 'citizenship-certificate'
  | 'rental-agreement'
  | 'affidavit'
  | 'shop-notice-poster';

interface TemplateFields {
  date: string;
  recipientTitle: string;
  organization: string;
  applicantName: string;
  fatherName: string;
  motherName: string;
  address: string;
  phone: string;
  nidOrId: string;
  subjectDetail: string;
  extraDetail: string;
}

interface TemplateDef {
  id: TemplateId;
  englishTitle: string;
  category: string;
  usesShopBranding: boolean;
  buildText: (f: TemplateFields, shop: ShopBrandingProfile, injectShop: boolean) => string;
}

const DEFAULT_FIELDS: TemplateFields = {
  date: new Date().toISOString().slice(0, 10),
  recipientTitle: 'বরাবর, প্রধান কর্মকর্তা / ব্যবস্থাপক',
  organization: 'প্রতিষ্ঠানের নাম, ঢাকা',
  applicantName: 'মোঃ তানভীর আহমেদ',
  fatherName: 'মোঃ রফিকুল ইসলাম',
  motherName: 'মোছাঃ রাবেয়া বেগম',
  address: 'গ্রাম/মহল্লা: মিরপুর-১০, থানা: মিরপুর, জেলা: ঢাকা',
  phone: '01700-000000',
  nidOrId: '1995261234567',
  subjectDetail: 'অফিস সহকারী / কম্পিউটার অপারেটর',
  extraDetail: '৩০ (ত্রিশ) হাজার টাকা',
};

const TEMPLATES: TemplateDef[] = [
  {
    id: 'job-application',
    englishTitle: 'Job Application (চাকরির আবেদনপত্র)',
    category: 'Career',
    usesShopBranding: false,
    buildText: (f) => `তারিখ: ${f.date}

${f.recipientTitle}
${f.organization}

বিষয়: "${f.subjectDetail}" পদে নিয়োগের জন্য আবেদন।

মহোদয়,
সবিনয় নিবেদন এই যে, বিশ্বস্ত সূত্রে/বিজ্ঞপ্তির মাধ্যমে জানতে পারলাম আপনার অধীনস্থ প্রতিষ্ঠানে "${f.subjectDetail}" পদে কিছুসংখ্যক যোগ্য লোক নিয়োগ করা হবে। আমি উক্ত পদের জন্য একজন আগ্রহী ও যোগ্য প্রার্থী হিসেবে আমার জীবনবৃত্তান্ত নিম্নে পেশ করছি:

১. প্রার্থীর নাম: ${f.applicantName}
২. পিতার নাম: ${f.fatherName}
৩. মাতার নাম: ${f.motherName}
৪. বর্তমান ঠিকানা: ${f.address}
৫. মোবাইল নম্বর: ${f.phone}
৬. জাতীয় পরিচয়পত্র নম্বর: ${f.nidOrId}

অতএব, বিনীত প্রার্থনা এই যে, আমার শিক্ষাগত যোগ্যতা ও অভিজ্ঞতা বিবেচনা করে আমাকে উক্ত পদে নিয়োগ দান করে বাধিত করবেন।

বিনীত নিবেদক,
${f.applicantName}
মোবাইল: ${f.phone}`,
  },
  {
    id: 'leave-letter',
    englishTitle: 'Leave Application Letter (ছুটির আবেদন)',
    category: 'Office / School',
    usesShopBranding: false,
    buildText: (f) => `তারিখ: ${f.date}

${f.recipientTitle}
${f.organization}

বিষয়: জরুরি প্রয়োজনে ছুটির আবেদন।

মহোদয়,
যথাবিহীত সম্মানপূর্বক বিনীত নিবেদন এই যে, আমি ${f.applicantName}, আপনার প্রতিষ্ঠানের একজন নিয়মিত সদস্য/কর্মী। পারিবারিক ও ব্যক্তিগত জরুরি প্রয়োজনে আমার আগামী ৩ (তিন) দিন ছুটি একান্ত প্রয়োজন।

উল্লেখ্য, ছুটির সময়কালে আমার জরুরি দায়িত্বসমূহ যথাযথভাবে সমন্বয় করা হয়েছে। ছুটি শেষে আমি যথাসময়ে কাজে যোগদান করবো।

অতএব, অনুগ্রহপূর্বক আমাকে উক্ত ৩ (তিন) দিনের ছুটি মঞ্জুর করে বাধিত করবেন।

আপনার একান্ত অনুগত,
${f.applicantName}
পরিচিতি/আইডি: ${f.nidOrId}
মোবাইল: ${f.phone}`,
  },
  {
    id: 'character-certificate',
    englishTitle: 'Character Certificate (চারিত্রিক সনদপত্র)',
    category: 'Certificate',
    usesShopBranding: true,
    buildText: (f, shop, injectShop) => `${injectShop ? `${shop.shopName}\n${shop.address} | ফোন: ${shop.phone}\n----------------------------------------\n\n` : ''}চারিত্রিক সনদপত্র

তারিখ: ${f.date}

এই মর্মে প্রত্যয়ন করা যাচ্ছে যে, ${f.applicantName}, পিতা: ${f.fatherName}, মাতা: ${f.motherName}, ঠিকানা: ${f.address}, জাতীয় পরিচয়পত্র নম্বর: ${f.nidOrId} — আমার ব্যক্তিগতভাবে পরিচিত।

তিনি জন্মসূত্রে বাংলাদেশের নাগরিক এবং অত্র এলাকার একজন স্থায়ী বাসিন্দা। আমার জানামতে, তিনি অত্যন্ত সৎ, পরিশ্রমী ও উত্তম চরিত্রের অধিকারী। তার বিরুদ্ধে কোনো রাষ্ট্রবিরোধী বা অসামাজিক কার্যকলাপের অভিযোগ নেই।

আমি তার জীবনের সার্বিক উন্নতি ও মঙ্গল কামনা করি।

স্বাক্ষর ও সিল:
${injectShop ? shop.ownerName : 'প্রত্যয়নকারীর নাম'}
${f.organization}`,
  },
  {
    id: 'income-certificate',
    englishTitle: 'Annual Income Certificate (আয়ের সনদপত্র)',
    category: 'Certificate',
    usesShopBranding: true,
    buildText: (f, shop, injectShop) => `${injectShop ? `${shop.shopName}\n${shop.address}\n----------------------------------------\n\n` : ''}বার্ষিক আয়ের সনদপত্র

তারিখ: ${f.date}

প্রত্যয়ন করা যাচ্ছে যে, ${f.applicantName}, পিতা: ${f.fatherName}, মাতা: ${f.motherName}, ঠিকানা: ${f.address}, এনআইডি: ${f.nidOrId} — অত্র এলাকার একজন স্থায়ী বাসিন্দা।

সরেজমিন তথ্য ও প্রাপ্ত কাগজপত্র অনুযায়ী, তার পরিবারের মাসিক গড় আয় প্রায় ${f.extraDetail} এবং বার্ষিক আয় আনুমানিক ৩,৬০,০০০/- (তিন লক্ষ ষাট হাজার) টাকা মাত্র।

এই সনদপত্রটি কেবল প্রদত্ত তথ্যের ভিত্তিতে ইস্যু করা হলো।

স্বাক্ষর ও সিল:
${f.organization}
তারিখ: ${f.date}`,
  },
  {
    id: 'citizenship-certificate',
    englishTitle: 'Citizenship Certificate (নাগরিকত্ব সনদপত্র)',
    category: 'Certificate',
    usesShopBranding: false,
    buildText: (f) => `নাগরিকত্ব সনদপত্র

তারিখ: ${f.date}

এই মর্মে প্রত্যয়ন করা যাচ্ছে যে, ${f.applicantName}, পিতা: ${f.fatherName}, মাতা: ${f.motherName}, সাং: ${f.address}, জাতীয় পরিচয়পত্র/জন্ম নিবন্ধন নং: ${f.nidOrId} — অত্র ওয়ার্ড/ইউনিয়নের একজন স্থায়ী বাসিন্দা এবং জন্মসূত্রে বাংলাদেশের নাগরিক।

আমার জানামতে তিনি কোনো রাষ্ট্রবিরোধী বা আইনশৃঙ্খলা পরিপন্থী কাজের সাথে জড়িত নন। তার নৈতিক চরিত্র ভালো।

আমি তার সর্বাঙ্গীণ মঙ্গল ও সাফল্য কামনা করছি।

চেয়ারম্যান / কাউন্সিলর
${f.organization}`,
  },
  {
    id: 'rental-agreement',
    englishTitle: 'House / Shop Rental Agreement (ভাড়ার চুক্তিনামা)',
    category: 'Legal',
    usesShopBranding: true,
    buildText: (f, shop, injectShop) => `বাসা / দোকান ভাড়ার চুক্তিনামা

তারিখ: ${f.date}

প্রথম পক্ষ (মালিক): ${injectShop ? shop.ownerName : f.fatherName}
ঠিকানা: ${injectShop ? shop.address : f.address}

দ্বিতীয় পক্ষ (ভাড়াটিয়া): ${f.applicantName}, পিতা: ${f.fatherName}, এনআইডি: ${f.nidOrId}, মোবাইল: ${f.phone}।

উভয় পক্ষ নিম্নবর্ণিত শর্তসাপেক্ষে ভাড়ার চুক্তিতে আবদ্ধ হইলাম:
১. মাসিক ভাড়া নির্ধারণ করা হয়েছে ${f.extraDetail} (প্রতি মাসের ১০ তারিখের মধ্যে পরিশোধযোগ্য)।
২. বিদ্যুৎ, গ্যাস ও পানির বিল ভাড়াটিয়া পৃথকভাবে পরিশোধ করবেন।
৩. কোনো পক্ষ বাসা/দোকান ছাড়তে চাইলে অন্তত ১ (এক) মাস পূর্বে লিখিত নোটিশ প্রদান করবেন।
৪. প্রাঙ্গণের কোনো প্রকার ক্ষতিসাধন করা যাবে না এবং বেআইনি কোনো কাজে ব্যবহার করা যাবে না।

সাক্ষীগণের উপস্থিতিতে স্বাক্ষর করা হলো।

প্রথম পক্ষের স্বাক্ষর: ________________    দ্বিতীয় পক্ষের স্বাক্ষর: ________________`,
  },
  {
    id: 'affidavit',
    englishTitle: 'Affidavit / Declaration (হলফনামা)',
    category: 'Legal',
    usesShopBranding: false,
    buildText: (f) => `হলফনামা (এফিডেভিট)

তারিখ: ${f.date}

আমি ${f.applicantName}, পিতা: ${f.fatherName}, মাতা: ${f.motherName}, সাং: ${f.address}, জাতীয় পরিচয়পত্র নং: ${f.nidOrId}, ধর্ম: ইসলাম, পেশা: ${f.subjectDetail}, জাতীয়তা: বাংলাদেশী — সজ্ঞানে, সুস্থ মস্তিষ্কে ও বিনা প্ররোচনায় এই মর্মে হলফপূর্বক ঘোষণা করছি যে:

১. আমার যাবতীয় কাগজপত্রে বর্ণিত নাম, পিতার নাম ও জন্ম সংক্রান্ত তথ্যাদি সম্পূর্ণ সত্য ও সঠিক।
২. উপরোক্ত তথ্যে কোনো প্রকার অসত্য বা বিভ্রান্তিকর তথ্য পাওয়া গেলে আমি আইনানুগভাবে দায়ী থাকবো।

উপরোক্ত বিবরণ আমার জ্ঞান ও বিশ্বাসমতে সম্পূর্ণ সত্য, এই মর্মে অদ্য ${f.date} তারিখে স্বাক্ষর প্রদান করিলাম।

হলফকারীর স্বাক্ষর: ____________________
শনাক্তকারীর স্বাক্ষর: ____________________`,
  },
  {
    id: 'shop-notice-poster',
    englishTitle: 'Shop Counter Notice Poster (দোকানের নোটিশ পোস্টার)',
    category: 'Shop Notice',
    usesShopBranding: true,
    buildText: (f, shop, injectShop) => `========================================
${injectShop ? shop.shopName : f.organization}
${injectShop ? `${shop.address} | হেল্পলাইন: ${shop.phone}` : ''}
========================================

জরুরি বিজ্ঞপ্তি / সেবা তালিকা

তারিখ: ${f.date}

সম্মানিত গ্রাহকবৃন্দ,
আমাদের দোকানে স্বল্প খরচে ও দ্রুততম সময়ে নিম্নোক্ত ডিজিটাল সেবাসমূহ প্রদান করা হয়:

• ফটোকপি, কালার প্রিন্ট ও লেমিনেটিং
• পাসপোর্ট ও স্ট্যাম্প সাইজ ছবি (সুট/কোট সংযোজনসহ)
• সরকারি চাকরির অনলাইন আবেদন ও প্রবেশপত্র ডাউনলোড
• সিভি (CV), বায়োডাটা, দলিল ও বাংলা কম্পোজ
• স্ক্যানিং, পিডিএফ কনভার্ট ও ইমেইল সেবা

${injectShop && shop.bkashNumber ? `বিকাশ নম্বর: ${shop.bkashNumber}` : ''}
${injectShop && shop.nagadNumber ? `নগদ নম্বর: ${shop.nagadNumber}` : ''}

অনুগ্রহ করে লাইনে দাঁড়িয়ে আপনার সেবা গ্রহণ করুন।
ধন্যবাদান্তে — ${injectShop ? shop.ownerName : f.applicantName}`,
  },
];

export default function BanglaFormTemplates() {
  const { branding } = useShop();
  const [selectedId, setSelectedId] = useState<TemplateId>('job-application');
  const [injectShop, setInjectShop] = useState<boolean>(true);
  const [fields, setFields] = useState<TemplateFields>(DEFAULT_FIELDS);
  const [customBody, setCustomBody] = useState<string | null>(null);
  const [fontSizePt, setFontSizePt] = useState<number>(12);
  const [textAlign, setTextAlign] = useState<'left' | 'center'>('left');

  const activeTemplate = useMemo(
    () => TEMPLATES.find((t) => t.id === selectedId) ?? TEMPLATES[0],
    [selectedId],
  );

  const generatedBody = useMemo(
    () => activeTemplate.buildText(fields, branding, injectShop),
    [activeTemplate, fields, branding, injectShop],
  );

  const documentText = customBody ?? generatedBody;

  const handleResetCustomer = useCallback(() => {
    setFields({ ...DEFAULT_FIELDS, date: new Date().toISOString().slice(0, 10) });
    setCustomBody(null);
  }, []);

  usePrivacyWipe(handleResetCustomer);

  const handleSelectTemplate = (id: TemplateId) => {
    setSelectedId(id);
    setCustomBody(null);
    setTextAlign(id === 'shop-notice-poster' ? 'center' : 'left');
  };

  const updateField = (key: keyof TemplateFields, val: string) => {
    setFields((prev) => ({ ...prev, [key]: val }));
    setCustomBody(null);
  };

  const handleDownloadTxt = () => {
    downloadBlob(
      new Blob([documentText], { type: 'text/plain;charset=utf-8' }),
      `${selectedId}-${fields.date}.txt`,
    );
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left Sidebar: Template Selector & English Controls */}
      <div className="space-y-5 lg:col-span-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              1. Select Printable Template
            </h2>
            <button
              type="button"
              onClick={handleResetCustomer}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-indigo-600 dark:text-slate-400"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset Fields
            </button>
          </div>

          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
            {TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => handleSelectTemplate(tpl.id)}
                className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                  selectedId === tpl.id
                    ? 'border-indigo-600 bg-indigo-50 font-semibold text-indigo-800 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-200'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800/60'
                }`}
              >
                <span className="truncate">{tpl.englishTitle}</span>
                <span className="ml-2 shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                  {tpl.category}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              2. Auto-Fill Form Fields
            </h2>
            {activeTemplate.usesShopBranding ? (
              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-700 dark:text-indigo-300">
                <input
                  type="checkbox"
                  checked={injectShop}
                  onChange={(e) => {
                    setInjectShop(e.target.checked);
                    setCustomBody(null);
                  }}
                  className="rounded text-indigo-600"
                />
                <Store className="h-3.5 w-3.5" />
                <span>Inject Shop Profile</span>
              </label>
            ) : null}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Date
              <input
                type="date"
                value={fields.date}
                onChange={(e) => updateField('date', e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </label>

            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Applicant / Party Name
              <input
                type="text"
                value={fields.applicantName}
                onChange={(e) => updateField('applicantName', e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </label>

            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Father's Name
              <input
                type="text"
                value={fields.fatherName}
                onChange={(e) => updateField('fatherName', e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </label>

            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Mother's Name
              <input
                type="text"
                value={fields.motherName}
                onChange={(e) => updateField('motherName', e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </label>

            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              NID / Registration No.
              <input
                type="text"
                value={fields.nidOrId}
                onChange={(e) => updateField('nidOrId', e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </label>

            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Phone Number
              <input
                type="text"
                value={fields.phone}
                onChange={(e) => updateField('phone', e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </label>
          </div>

          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Recipient / Organization / Authority
            <input
              type="text"
              value={fields.organization}
              onChange={(e) => updateField('organization', e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </label>

          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Address
            <input
              type="text"
              value={fields.address}
              onChange={(e) => updateField('address', e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Role / Profession / Subject
              <input
                type="text"
                value={fields.subjectDetail}
                onChange={(e) => updateField('subjectDetail', e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </label>

            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Rent / Income Amount
              <input
                type="text"
                value={fields.extraDetail}
                onChange={(e) => updateField('extraDetail', e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Right Editable A4 Document */}
      <div className="lg:col-span-7">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                <FileText className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                <span>Editable A4 Document Preview</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Edit any line directly below before printing to A4.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Font size"
                value={fontSizePt}
                onChange={(e) => setFontSizePt(Number(e.target.value))}
                className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                <option value={11}>11 pt</option>
                <option value={12}>12 pt</option>
                <option value={14}>14 pt</option>
                <option value={16}>16 pt (Poster)</option>
              </select>

              <button
                type="button"
                onClick={handleDownloadTxt}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <Download className="h-3.5 w-3.5" />
                <span>.txt</span>
              </button>

              <PrintPortal paperSize="A4" triggerLabel="Print A4">
                <div
                  style={{
                    width: '210mm',
                    minHeight: '297mm',
                    padding: '18mm 20mm',
                    background: '#ffffff',
                    color: '#0f172a',
                    fontSize: `${fontSizePt}pt`,
                    lineHeight: 1.7,
                    textAlign,
                    whiteSpace: 'pre-wrap',
                    fontFamily: 'system-ui, -apple-system, sans-serif',
                  }}
                >
                  {documentText}
                </div>
              </PrintPortal>
            </div>
          </div>

          <textarea
            value={documentText}
            onChange={(e) => setCustomBody(e.target.value)}
            rows={20}
            style={{ fontSize: `${Math.max(13, fontSizePt)}px`, textAlign }}
            className="w-full rounded-xl border border-slate-300 bg-white p-5 leading-relaxed text-slate-900 shadow-inner focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>
      </div>
    </div>
  );
}
