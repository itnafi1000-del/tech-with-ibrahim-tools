export type BdPortalCategory = 'admission' | 'jobs' | 'civil' | 'fees' | 'education';

export interface BdPortalFormField {
  key: string;
  label: string;
  placeholder: string;
  source?: 'name' | 'phone' | 'notes';
}

export interface BdPortalItem {
  slug: string;
  name: string;
  shortName: string;
  category: BdPortalCategory;
  officialUrl: string;
  summary: string;
  keywords: string[];
  feeRange: string;
  paymentMethods: string[];
  photoSpec: string;
  signatureSpec: string;
  requiredDocuments: string[];
  stepByStepGuide: string[];
  formFields: BdPortalFormField[];
  relatedToolSlugs: string[];
  notes?: string;
  isCustom?: boolean;
}

export const BD_PORTAL_CATEGORIES: Array<{
  id: BdPortalCategory | 'all';
  label: string;
  description: string;
}> = [
  { id: 'all', label: 'All Portals', description: 'Complete Bangladesh shopkeeper directory' },
  { id: 'admission', label: 'Admissions', description: 'School, College, NU, GST, Medical & Universities' },
  { id: 'jobs', label: 'Govt & Private Jobs', description: 'Teletalk AllJobs, BPSC, Banks, Primary & NTRCA' },
  { id: 'civil', label: 'NID, Passport & Civil', description: 'e-Passport, NID, Birth Reg, Driving, Police & Visa' },
  { id: 'fees', label: 'Fees, Tax & Land', description: 'EkPay, e-TIN, Land Tax, e-Mutation, Challan & Bills' },
  { id: 'education', label: 'Boards & Results', description: 'SSC/HSC Results, Board Notices, NU & Stipends' },
];

const STD_NAME_PHONE: BdPortalFormField[] = [
  { key: 'applicantName', label: 'Applicant Full Name', placeholder: 'As on SSC/NID certificate', source: 'name' },
  { key: 'mobile', label: 'Mobile Number (OTP/SMS)', placeholder: '01XXXXXXXXX', source: 'phone' },
];

export const BD_PORTALS: BdPortalItem[] = [
  // --- ADMISSIONS (9) ---
  {
    slug: 'xi-class-admission',
    name: 'XI Class (HSC) College Admission',
    shortName: 'XI Admission',
    category: 'admission',
    officialUrl: 'https://xiclassadmission.gov.bd/',
    summary: 'Centralized online HSC college admission system across all Bangladesh education boards.',
    keywords: ['xi', 'hsc', 'college', 'vorti', 'admission', 'eleven', 'inter'],
    feeRange: 'BDT 150 application fee',
    paymentMethods: ['bKash', 'Nagad', 'Rocket', 'Sonali Seba', 'SureCash'],
    photoSpec: 'Not required during initial choice submission; keep 300x300 px JPG ready for college enrollment.',
    signatureSpec: 'Not required online; needed on final college form.',
    requiredDocuments: [
      'SSC Roll Number & Registration Number',
      'Passing Year & Education Board Name',
      'Valid active mobile number for OTP & Security PIN',
      'List of 5 to 10 preferred colleges with EIIN & Shift/Version/Group',
      'Quota certificate (if Freedom Fighter / Education Quota applies)',
    ],
    stepByStepGuide: [
      'Verify SSC result details (Roll, Board, Year, Reg No.) and confirm minimum GPA per target college.',
      'Complete BDT 150 fee payment via bKash/Nagad/Sonali Seba using Roll, Board, Year, and Reg No.',
      'Save Transaction ID (TrxID) and customer mobile SMS Security PIN immediately.',
      'Login to xiclassadmission.gov.bd, enter 5-10 ordered college preferences, review shifts/groups, and submit.',
      'Print the confirmation PDF twice (one for customer, one archived in customer folder).',
    ],
    formFields: [
      ...STD_NAME_PHONE,
      { key: 'sscRoll', label: 'SSC Roll Number', placeholder: '6-digit roll number' },
      { key: 'sscReg', label: 'SSC Registration Number', placeholder: '10-digit reg number' },
      { key: 'board', label: 'Education Board & Year', placeholder: 'e.g. Dhaka 2026' },
      { key: 'trxId', label: 'Payment TrxID & Security PIN', placeholder: 'Save TrxID safely' },
      { key: 'colleges', label: 'Preferred College EIIN List', placeholder: '1. EIIN / Group / Shift' },
    ],
    relatedToolSlugs: ['passport-photo-maker', 'bd-govt-job-photo-resizer', 'pdf-merger'],
  },
  {
    slug: 'national-university-admission',
    name: 'National University (NU) Admission',
    shortName: 'NU Admission',
    category: 'admission',
    officialUrl: 'http://app1.nu.edu.bd/',
    summary: 'Honours, Degree Pass, Masters, and Preliminary admission portal for National University colleges.',
    keywords: ['nu', 'national university', 'honours', 'degree', 'masters', 'vorti'],
    feeRange: 'BDT 350 - 500 primary application fee',
    paymentMethods: ['Mobile Banking (College Prescribed)', 'Sonali Bank'],
    photoSpec: '120x150 px (width x height), JPG format, max 50 KB',
    signatureSpec: 'Scan ready for college final verification if requested.',
    requiredDocuments: [
      'SSC Roll, Registration No., Board & Passing Year',
      'HSC Roll, Registration No., Board & Passing Year',
      'Passport-size photo resized to 120x150 px (max 50 KB)',
      'Active mobile number for Roll/PIN SMS',
      'Preferred college name, subject priority list, and quota info',
    ],
    stepByStepGuide: [
      'Resize customer photo to exact 120x150 px JPG under 50 KB using Image Resizer.',
      'Open NU Admission Portal and choose Honours, Degree, or Masters tab.',
      'Enter SSC & HSC Roll, Board, and Year carefully and verify fetched name/parents/GPA.',
      'Select district, college, and ordered subject preferences, upload photo, and submit.',
      'Download the Final PDF form and instruct the customer to pay the college fee within deadline.',
    ],
    formFields: [
      ...STD_NAME_PHONE,
      { key: 'sscInfo', label: 'SSC Roll / Reg / Board / Year', placeholder: 'SSC academic info' },
      { key: 'hscInfo', label: 'HSC Roll / Reg / Board / Year', placeholder: 'HSC academic info' },
      { key: 'collegeSubject', label: 'Target College & Subjects', placeholder: 'College EIIN + Subject order' },
      { key: 'nuRollPin', label: 'Generated NU Roll & PIN', placeholder: 'Record after submit' },
    ],
    relatedToolSlugs: ['bd-govt-job-photo-resizer', 'img-compressor', 'passport-photo-maker'],
  },
  {
    slug: 'gst-admission',
    name: 'GST Integrated University Admission',
    shortName: 'GST Admission',
    category: 'admission',
    officialUrl: 'https://gstadmission.ac.bd/',
    summary: 'Cluster admission test portal for general, science, and technology public universities.',
    keywords: ['gst', 'guccho', 'university', 'admission', 'vorti', 'cluster'],
    feeRange: 'BDT 1,500 (Science/Arts/Commerce)',
    paymentMethods: ['bKash', 'Nagad', 'Rocket', 'Bank Cards'],
    photoSpec: '300x300 px JPG, max 100 KB, plain light background',
    signatureSpec: '300x80 px JPG, max 60 KB',
    requiredDocuments: [
      'SSC & HSC Roll, Registration No., Board & Year',
      'Photo (300x300 px) and Signature (300x80 px)',
      'Active mobile number & email address',
      'Preferred exam center city selection',
    ],
    stepByStepGuide: [
      'Check unit eligibility based on SSC + HSC combined GPA.',
      'Verify mobile number via OTP and save the generated Applicant ID and Password.',
      'Upload 300x300 photo and 300x80 signature, choose exam center priority.',
      'Complete fee payment and download Applicant Copy + Admit Card later.',
    ],
    formFields: [
      ...STD_NAME_PHONE,
      { key: 'email', label: 'Email Address', placeholder: 'applicant@example.com' },
      { key: 'sscInfo', label: 'SSC Roll / Reg / Board / Year', placeholder: 'SSC details' },
      { key: 'hscInfo', label: 'HSC Roll / Reg / Board / Year', placeholder: 'HSC details' },
      { key: 'unitCenter', label: 'Unit & Exam Center', placeholder: 'Unit A/B/C + Center' },
      { key: 'applicantIdPass', label: 'Applicant ID & Password', placeholder: 'Save credentials' },
    ],
    relatedToolSlugs: ['bd-govt-job-photo-resizer', 'passport-photo-maker', 'pdf-merger'],
  },
  {
    slug: 'medical-dental-admission',
    name: 'MBBS & BDS Medical Admission (DGME)',
    shortName: 'Medical Admission',
    category: 'admission',
    officialUrl: 'http://dgme.teletalk.com.bd/',
    summary: 'Official DGME Teletalk portal for MBBS (Medical) and BDS (Dental) admission tests.',
    keywords: ['medical', 'mbbs', 'bds', 'dental', 'dgme', 'teletalk', 'vorti'],
    feeRange: 'BDT 1,000 (Teletalk Prepaid SMS)',
    paymentMethods: ['Teletalk Prepaid SIM'],
    photoSpec: '300x300 px JPG, max 100 KB',
    signatureSpec: '300x80 px JPG, max 60 KB',
    requiredDocuments: [
      'SSC & HSC Roll, Board, Year & GPA (check Biology GPA requirement)',
      'Photo (300x300 px) and Signature (300x80 px)',
      'Medical College order of preference list (all government colleges)',
      'Teletalk Prepaid SIM with at least BDT 1,050 balance',
    ],
    stepByStepGuide: [
      'Validate total GPA and Biology GPA against current DGME circular.',
      'Prepare exact 300x300 photo and 300x80 signature.',
      'Fill college preference order carefully before submitting.',
      'Copy User ID and send both Teletalk confirmation SMS messages (1st SMS -> PIN, 2nd SMS -> YES).',
      'Print Applicant Copy and save User ID + Password under customer folder.',
    ],
    formFields: [
      ...STD_NAME_PHONE,
      { key: 'sscHsc', label: 'SSC & HSC Roll / Board / Year', placeholder: 'Both exam details' },
      { key: 'quota', label: 'Quota / District', placeholder: 'General / FF / Tribal' },
      { key: 'userIdPin', label: 'Teletalk User ID & Password', placeholder: 'Save after payment' },
    ],
    relatedToolSlugs: ['bd-govt-job-photo-resizer', 'passport-photo-maker', 'img-compressor'],
  },
  {
    slug: 'du-admission',
    name: 'University of Dhaka (DU) Admission',
    shortName: 'DU Admission',
    category: 'admission',
    officialUrl: 'https://admission.eis.du.ac.bd/',
    summary: 'Undergraduate admission portal for Dhaka University units (Science, Arts, Business, Fine Arts).',
    keywords: ['du', 'dhaka university', 'admission', 'vorti', 'ka kha ga'],
    feeRange: 'BDT 1,050 per unit',
    paymentMethods: ['Sonali/Janata/Agrani/Rupali Bank', 'bKash', 'Nagad', 'Rocket'],
    photoSpec: '360x540 to 540x720 px (approx 2:3 ratio), JPG under 200 KB',
    signatureSpec: 'Scan ready if requested on admit card.',
    requiredDocuments: [
      'SSC & HSC Roll, Board, Year & Registration Number',
      'Valid personal mobile number (for verification SMS)',
      'Portrait photo matching DU aspect guidelines',
      'Target unit(s) and regional exam center choice',
    ],
    stepByStepGuide: [
      'Verify SSC/HSC eligibility for the target DU unit.',
      'Login with HSC/SSC info, send required verification SMS to activate account.',
      'Upload portrait photo, choose exam center division, and select target unit.',
      'Generate payslip or pay via mobile banking, then print payment receipt.',
    ],
    formFields: [
      ...STD_NAME_PHONE,
      { key: 'sscHsc', label: 'SSC & HSC Info', placeholder: 'Roll / Reg / Board / Year' },
      { key: 'unitCenter', label: 'Unit & Division Center', placeholder: 'e.g. Science / Dhaka' },
    ],
    relatedToolSlugs: ['bd-govt-job-photo-resizer', 'img-compressor', 'passport-photo-maker'],
  },
  {
    slug: 'buet-admission',
    name: 'BUET Undergraduate Admission',
    shortName: 'BUET Admission',
    category: 'admission',
    officialUrl: 'https://ugadmission.buet.ac.bd/',
    summary: 'Bangladesh University of Engineering & Technology preliminary and written admission portal.',
    keywords: ['buet', 'engineering', 'admission', 'vorti', 'architecture'],
    feeRange: 'BDT 1,000 - 1,300',
    paymentMethods: ['bKash', 'Nagad', 'Rocket', 'Sonali Bank'],
    photoSpec: '300x300 px JPG, clear plain background',
    signatureSpec: '300x80 px JPG, dark ink on white paper',
    requiredDocuments: [
      'SSC & HSC Roll, Reg No., Board & Marks/GPA',
      'Photo (300x300 px) and Signature (300x80 px)',
      'English/Bangla version preference and Group (Ka/Kha)',
    ],
    stepByStepGuide: [
      'Check BUET circular subject-grade cutoffs (Math, Physics, Chemistry, English).',
      'Submit online form with photo & signature, pay fee, and print confirmation sheet.',
    ],
    formFields: [
      ...STD_NAME_PHONE,
      { key: 'sscHsc', label: 'SSC & HSC Details', placeholder: 'Roll / Reg / Board / Year' },
      { key: 'group', label: 'Group & Version', placeholder: 'Ka / Kha, Bangla / English' },
    ],
    relatedToolSlugs: ['bd-govt-job-photo-resizer', 'passport-photo-maker'],
  },
  {
    slug: 'bteb-admission',
    name: 'BTEB Diploma & Polytechnic Admission',
    shortName: 'BTEB Admission',
    category: 'admission',
    officialUrl: 'http://btebadmission.gov.bd/',
    summary: 'Technical Education Board diploma in engineering, textile, agriculture, and HSC-BM admissions.',
    keywords: ['bteb', 'polytechnic', 'diploma', 'technical', 'vorti'],
    feeRange: 'BDT 160 - 200',
    paymentMethods: ['bKash', 'Nagad', 'Rocket', 'SureCash', 'Teletalk'],
    photoSpec: '120x150 px JPG, max 50 KB',
    signatureSpec: 'Not required during choice stage.',
    requiredDocuments: [
      'SSC/Dakhil/Vocational Roll, Board, Year & Reg No.',
      'Resized passport photo (120x150 px)',
      'List of preferred Polytechnic Institutes & Technologies',
    ],
    stepByStepGuide: [
      'Pay application fee first using SSC Roll/Board/Year and save TrxID.',
      'Fill institute and trade priority list, upload photo, submit, and print receipt.',
    ],
    formFields: [
      ...STD_NAME_PHONE,
      { key: 'sscInfo', label: 'SSC Roll / Reg / Board / Year', placeholder: 'Academic info' },
      { key: 'institutes', label: 'Preferred Institutes & Trades', placeholder: 'Computer / Civil / Electrical' },
    ],
    relatedToolSlugs: ['bd-govt-job-photo-resizer', 'passport-photo-maker'],
  },
  {
    slug: 'gov-school-admission-gsa',
    name: 'GSA Govt & Private School Admission (Class 1-9)',
    shortName: 'GSA School Lottery',
    category: 'admission',
    officialUrl: 'https://gsa.teletalk.com.bd/',
    summary: 'Annual digital lottery admission portal for government and private secondary schools.',
    keywords: ['gsa', 'school', 'lottery', 'class 1', 'class 6', 'class 9', 'vorti'],
    feeRange: 'BDT 110 (Teletalk Prepaid SMS)',
    paymentMethods: ['Teletalk Prepaid SIM'],
    photoSpec: '300x300 px JPG, max 100 KB',
    signatureSpec: 'Not required for school lottery.',
    requiredDocuments: [
      'Student 17-digit Online Birth Registration Number (English)',
      'Student Name, Father & Mother Name (exact match to Birth Cert)',
      'Passport photo (300x300 px, JPG under 100 KB)',
      'Preferred 5 schools list with shift and version',
      'Teletalk Prepaid SIM for BDT 110 payment SMS',
    ],
    stepByStepGuide: [
      'Double-check student age eligibility for the target class and 17-digit Birth Reg No.',
      'Resize photo to 300x300 px, enter parent details & up to 5 school choices.',
      'Submit, record User ID, pay via Teletalk 1st & 2nd SMS, and print Applicant Copy.',
    ],
    formFields: [
      ...STD_NAME_PHONE,
      { key: 'birthReg', label: '17-Digit Birth Reg No.', placeholder: 'Student BDRIS number' },
      { key: 'targetClass', label: 'Class & Shift / Version', placeholder: 'e.g. Class 6 Morning Bangla' },
      { key: 'userId', label: 'Teletalk User ID', placeholder: 'Save after submit' },
    ],
    relatedToolSlugs: ['bd-govt-job-photo-resizer', 'passport-photo-maker'],
  },
  {
    slug: 'agri-cluster-admission',
    name: 'Agricultural Cluster University Admission',
    shortName: 'Agri Cluster',
    category: 'admission',
    officialUrl: 'https://acas.edu.bd/',
    summary: 'Combined admission test portal for Bangladesh public agricultural universities.',
    keywords: ['agri', 'krishi', 'acas', 'agricultural', 'vorti'],
    feeRange: 'BDT 1,200',
    paymentMethods: ['bKash', 'Nagad', 'Rocket'],
    photoSpec: '300x300 px JPG, max 100 KB',
    signatureSpec: '300x80 px JPG, max 60 KB',
    requiredDocuments: [
      'SSC & HSC Roll, Board, Year & Reg No.',
      'Photo (300x300 px) and Signature (300x80 px)',
      'Preferred university order & exam center choice',
    ],
    stepByStepGuide: [
      'Verify minimum GPA per circular, upload photo & signature, pay fee via MFS, and save copy.',
    ],
    formFields: [
      ...STD_NAME_PHONE,
      { key: 'sscHsc', label: 'SSC & HSC Details', placeholder: 'Roll / Reg / Board / Year' },
    ],
    relatedToolSlugs: ['bd-govt-job-photo-resizer', 'passport-photo-maker'],
  },

  // --- GOVT & PRIVATE JOBS (7) ---
  {
    slug: 'teletalk-alljobs',
    name: 'Teletalk AllJobs Govt Recruitment Hub',
    shortName: 'Teletalk AllJobs',
    category: 'jobs',
    officialUrl: 'https://alljobs.teletalk.com.bd/',
    summary: 'Central directory of all active Bangladesh government job circulars and Teletalk application forms.',
    keywords: ['teletalk', 'alljobs', 'job', 'chakri', 'govt', 'apply', 'abedon', 'sorkari'],
    feeRange: 'BDT 56 - 223 (Teletalk SMS)',
    paymentMethods: ['Teletalk Prepaid SIM'],
    photoSpec: '300x300 px JPG, max 100 KB',
    signatureSpec: '300x80 px JPG, max 60 KB',
    requiredDocuments: [
      'NID or Birth Registration Number',
      'SSC, HSC, Honours/Masters certificate details (Roll, Board, Year, GPA/CGPA)',
      'Present & Permanent Address with Post Code',
      'Photo (300x300 px) and Signature (300x80 px)',
      'Teletalk Prepaid SIM with enough balance for fee + SMS',
    ],
    stepByStepGuide: [
      'Confirm circular age limit, district eligibility, and educational qualification.',
      'Prepare 300x300 photo and 300x80 signature (use Image Resizer & Passport Photo Sheet).',
      'Fill form carefully (match spellings with SSC & NID), preview every field, and submit.',
      'Save Applicant Copy PDF and User ID immediately into the customer folder.',
      'Send Teletalk 1st SMS (ORG <UserID>) and 2nd SMS (ORG YES <PIN>) within 72 hours.',
    ],
    formFields: [
      ...STD_NAME_PHONE,
      { key: 'nid', label: 'NID / Birth Reg No.', placeholder: '10/13/17 digit ID' },
      { key: 'parents', label: 'Father & Mother Name', placeholder: 'Exact certificate spelling' },
      { key: 'address', label: 'Permanent District & Post Code', placeholder: 'District / Upazila / Post' },
      { key: 'education', label: 'SSC / HSC / Degree Summary', placeholder: 'Roll, Board, Year, GPA' },
      { key: 'userId', label: 'Post Name & Teletalk User ID', placeholder: 'Save User ID after submit' },
    ],
    relatedToolSlugs: ['bd-govt-job-photo-resizer', 'passport-photo-maker', 'pdf-merger'],
  },
  {
    slug: 'bpsc-bcs-apply',
    name: 'BPSC / BCS & Non-Cadre Job Portal',
    shortName: 'BPSC / BCS',
    category: 'jobs',
    officialUrl: 'http://bpsc.teletalk.com.bd/',
    summary: 'Bangladesh Public Service Commission portal for BCS Cadre and Non-Cadre government exams.',
    keywords: ['bcs', 'bpsc', 'cadre', 'non-cadre', 'chakri', 'job', 'teletalk'],
    feeRange: 'BDT 200 - 700 (Teletalk SMS)',
    paymentMethods: ['Teletalk Prepaid SIM'],
    photoSpec: '300x300 px JPG, max 100 KB, plain light background',
    signatureSpec: '300x80 px JPG, max 60 KB',
    requiredDocuments: [
      'NID Number & Active Mobile Number',
      'SSC, HSC, Graduation & Post-Graduation full transcript details',
      'Cadre choice preference list (written down before starting)',
      'Photo (300x300 px) and Signature (300x80 px)',
      'Height / Weight / Chest measurement (for Police/Ansar cadre)',
    ],
    stepByStepGuide: [
      'Collect full transcript details and confirmed cadre choice order on paper first.',
      'Fill BPSC Form-1 (Personal), Form-2 (Academic), and Form-3 (Cadre Choice) without rushing.',
      'Upload 300x300 photo and 300x80 signature, double-check preview, and submit.',
      'Save BSPC Applicant Copy + User ID + send Teletalk payment SMS within deadline.',
    ],
    formFields: [
      ...STD_NAME_PHONE,
      { key: 'nid', label: 'NID Number', placeholder: '10/13/17 digits' },
      { key: 'cadreOrder', label: 'Cadre Preference Order', placeholder: 'e.g. Admin, Police, Foreign...' },
      { key: 'examCenter', label: 'Exam Center Division', placeholder: 'e.g. Dhaka / Rajshahi' },
      { key: 'userId', label: 'BPSC User ID', placeholder: 'Record after submit' },
    ],
    relatedToolSlugs: ['bd-govt-job-photo-resizer', 'passport-photo-maker', 'img-compressor'],
  },
  {
    slug: 'dpe-primary-teacher',
    name: 'Primary School Assistant Teacher (DPE)',
    shortName: 'DPE Primary',
    category: 'jobs',
    officialUrl: 'http://dpe.teletalk.com.bd/',
    summary: 'Directorate of Primary Education recruitment portal for Assistant Teacher posts.',
    keywords: ['dpe', 'primary', 'teacher', 'shikkhok', 'chakri', 'job'],
    feeRange: 'BDT 110 - 223',
    paymentMethods: ['Teletalk Prepaid SIM'],
    photoSpec: '300x300 px JPG, max 100 KB',
    signatureSpec: '300x80 px JPG, max 60 KB',
    requiredDocuments: [
      'NID & SSC/HSC/Honours/Degree certificate info',
      'Permanent Upazila & District (determines quota/post eligibility)',
      'Photo (300x300 px) and Signature (300x80 px)',
    ],
    stepByStepGuide: [
      'Verify permanent district/upazila matches NID and circular vacancy list.',
      'Complete form, upload resized photo/signature, print Applicant Copy, and pay via Teletalk SMS.',
    ],
    formFields: [
      ...STD_NAME_PHONE,
      { key: 'nid', label: 'NID Number', placeholder: '10/13/17 digits' },
      { key: 'upazila', label: 'Permanent District & Upazila', placeholder: 'Must match NID' },
      { key: 'userId', label: 'DPE User ID', placeholder: 'Save after submit' },
    ],
    relatedToolSlugs: ['bd-govt-job-photo-resizer', 'passport-photo-maker'],
  },
  {
    slug: 'ntrca-teacher-registration',
    name: 'NTRCA Teacher Registration & Circular',
    shortName: 'NTRCA',
    category: 'jobs',
    officialUrl: 'http://ntrca.teletalk.com.bd/',
    summary: 'Non-Government Teachers Registration and Certification Authority exam & appointment portal.',
    keywords: ['ntrca', 'nibondhon', 'teacher', 'mpo', 'chakri', 'job'],
    feeRange: 'BDT 350 - 1,000',
    paymentMethods: ['Teletalk Prepaid SIM'],
    photoSpec: '300x300 px JPG, max 100 KB',
    signatureSpec: '300x80 px JPG, max 60 KB',
    requiredDocuments: [
      'NID, SSC/HSC/Honours/Fazil/Kamil/Masters info',
      'Exact Subject Code for registration exam',
      'Photo (300x300 px) and Signature (300x80 px)',
    ],
    stepByStepGuide: [
      'Select exact School / School-2 / College level and matching subject code.',
      'Upload photo & signature, print Applicant Copy, and complete Teletalk SMS fee payment.',
    ],
    formFields: [
      ...STD_NAME_PHONE,
      { key: 'level', label: 'Exam Level & Subject', placeholder: 'School / College + Subject' },
      { key: 'userId', label: 'NTRCA User ID', placeholder: 'Save after submit' },
    ],
    relatedToolSlugs: ['bd-govt-job-photo-resizer', 'passport-photo-maker'],
  },
  {
    slug: 'bangladesh-bank-erecruitment',
    name: 'Bangladesh Bank & Combined Banks Job Portal',
    shortName: 'Bank Jobs (BB)',
    category: 'jobs',
    officialUrl: 'https://erecruitment.bb.org.bd/',
    summary: 'Official recruitment portal for Bangladesh Bank and Combined State-Owned Commercial Banks.',
    keywords: ['bank', 'bangladesh bank', 'bb', 'sonali', 'janata', 'job', 'chakri', 'cv'],
    feeRange: 'BDT 200 (Rocket / DBBL)',
    paymentMethods: ['Rocket (DBBL)', 'Teletalk (selected circulars)'],
    photoSpec: '600x600 px JPG, max 100 KB',
    signatureSpec: '300x80 px JPG, max 60 KB',
    requiredDocuments: [
      'Bangladesh Bank CV ID & Password (or create new profile)',
      'NID, Passport-size photo (600x600 px), Signature (300x80 px)',
      'Complete academic marks/GPA/CGPA & passing dates',
      'Rocket account for BDT 200 Job ID fee payment',
    ],
    stepByStepGuide: [
      'Login or register a permanent Bangladesh Bank CV profile and store CV ID + Password in customer folder.',
      'Upload 600x600 px photo and 300x80 px signature, then apply using CV ID + circular Job ID.',
      'Pay fee via Rocket using Job ID and CV Tracking Number, then download Tracking Page PDF.',
    ],
    formFields: [
      ...STD_NAME_PHONE,
      { key: 'cvId', label: 'BB CV ID & Password', placeholder: 'Save permanent credentials' },
      { key: 'jobId', label: 'Circular Job ID', placeholder: 'e.g. 10215' },
      { key: 'trackingNo', label: 'Payment Tracking Number', placeholder: 'Save after submit' },
    ],
    relatedToolSlugs: ['bd-govt-job-photo-resizer', 'img-compressor', 'passport-photo-maker'],
  },
  {
    slug: 'bd-police-recruitment',
    name: 'Bangladesh Police (TRC / SI / Sergeant)',
    shortName: 'BD Police Jobs',
    category: 'jobs',
    officialUrl: 'http://police.teletalk.com.bd/',
    summary: 'Official Bangladesh Police online recruitment portal for Constable, SI, and Sergeant positions.',
    keywords: ['police', 'trc', 'constable', 'si', 'sergeant', 'chakri', 'job'],
    feeRange: 'BDT 40 - 200 (Teletalk SMS)',
    paymentMethods: ['Teletalk Prepaid SIM'],
    photoSpec: '300x300 px JPG, max 100 KB',
    signatureSpec: '300x80 px JPG, max 60 KB',
    requiredDocuments: [
      'SSC/HSC/Honours certificate details & NID/Birth Reg No.',
      'Physical measurements (Height, Weight, Chest)',
      'Photo (300x300 px) and Signature (300x80 px)',
    ],
    stepByStepGuide: [
      'Verify district physical measurement standards before submitting.',
      'Complete online application, print Applicant Copy, and pay via Teletalk SMS.',
    ],
    formFields: [
      ...STD_NAME_PHONE,
      { key: 'district', label: 'Permanent District', placeholder: 'For physical test center' },
      { key: 'userId', label: 'Teletalk User ID', placeholder: 'Save after submit' },
    ],
    relatedToolSlugs: ['bd-govt-job-photo-resizer', 'passport-photo-maker'],
  },
  {
    slug: 'bdjobs-private',
    name: 'Bdjobs Private & Corporate Job Portal',
    shortName: 'Bdjobs',
    category: 'jobs',
    officialUrl: 'https://www.bdjobs.com/',
    summary: 'Largest private-sector, NGO, bank, and corporate job portal in Bangladesh.',
    keywords: ['bdjobs', 'private job', 'cv', 'resume', 'corporate', 'ngo'],
    feeRange: 'Free to apply (CV creation)',
    paymentMethods: ['Free'],
    photoSpec: '300x300 px JPG, professional plain background',
    signatureSpec: 'Optional',
    requiredDocuments: [
      'Updated CV / Resume details (Education, Experience, Skills)',
      '2 professional References (Name, Designation, Phone, Email)',
      'Email address, mobile number & passport photo',
    ],
    stepByStepGuide: [
      'Build or polish customer CV cleanly, upload photo, and complete profile to 80%+ completeness.',
      'Save Bdjobs login credentials in customer notes for future job applications.',
    ],
    formFields: [
      ...STD_NAME_PHONE,
      { key: 'email', label: 'Email & Login ID', placeholder: 'user@example.com' },
      { key: 'targetRole', label: 'Target Job Category', placeholder: 'Accountant / Sales / IT' },
    ],
    relatedToolSlugs: ['bd-govt-job-photo-resizer', 'passport-photo-maker', 'pdf-merger'],
  },

  // --- NID, PASSPORT & CIVIL SERVICES (7) ---
  {
    slug: 'epassport-bangladesh',
    name: 'Bangladesh e-Passport Online Application',
    shortName: 'e-Passport',
    category: 'civil',
    officialUrl: 'https://www.epassport.gov.bd/',
    summary: 'Official Department of Immigration & Passports portal for new e-Passport, renewal, and status checks.',
    keywords: ['passport', 'epassport', 'e-passport', 'abedon', 'renewal', 'mrp'],
    feeRange: 'BDT 4,025 - 13,800 (depends on pages, validity & urgency)',
    paymentMethods: ['A-Challan (Sonali Bank / EkPay / bKash / Nagad)'],
    photoSpec: 'No photo upload needed online (captured live at RPO); bring printed A-Challan & documents.',
    signatureSpec: 'Captured live at Passport Office.',
    requiredDocuments: [
      'Original NID Card (Age 20+) or Online Birth Registration Certificate (Under 18)',
      'Father & Mother NID numbers (mandatory for minors)',
      'Previous Passport (for Renewal / Re-issue)',
      'A-Challan Payment Slip (exact fee for 48/64 pages, 5/10 years, Regular/Express)',
      'Profession proof / Utility bill / Marriage certificate (if applicable)',
    ],
    stepByStepGuide: [
      'Select nearest Regional Passport Office (RPO) by customer permanent/present address.',
      'Register account with email & OTP; verify EXACT spelling match with NID/Birth Certificate.',
      'Complete e-Passport application, review Summary PDF carefully BEFORE clicking Submit.',
      'Pay exact fee via A-Challan / EkPay, download Payment Slip & Application Summary PDF.',
      'Save both PDFs + Application ID into customer folder and print 2 sets.',
    ],
    formFields: [
      ...STD_NAME_PHONE,
      { key: 'email', label: 'Email for Portal Account', placeholder: 'customer@gmail.com' },
      { key: 'nidOrBrc', label: 'NID / Birth Reg No.', placeholder: 'Must match spelling' },
      { key: 'rpo', label: 'Passport Office (RPO)', placeholder: 'e.g. Agargaon / Uttara / District' },
      { key: 'package', label: 'Pages / Years / Delivery', placeholder: '48p 10y Regular' },
      { key: 'appId', label: 'OID / Application ID', placeholder: 'Save for appointment & status' },
    ],
    relatedToolSlugs: ['id-print-studio', 'pdf-merger', 'bd-govt-job-photo-resizer'],
  },
  {
    slug: 'nid-services-bd',
    name: 'NID Services Portal (Bangladesh Election Commission)',
    shortName: 'NID Services',
    category: 'civil',
    officialUrl: 'https://services.nidw.gov.bd/',
    summary: 'New voter registration, NID copy download, correction request, reissue, and address transfer.',
    keywords: ['nid', 'voter', 'smart card', 'correction', 'songshodhon', 'id card', 'download'],
    feeRange: 'BDT 230 - 575 (correction / reissue fee)',
    paymentMethods: ['bKash', 'Nagad', 'Rocket', 'Sonali Bank'],
    photoSpec: 'Face verification done via NID Wallet app on smartphone for online download.',
    signatureSpec: 'Uploaded PDF supporting docs must be under 2 MB each.',
    requiredDocuments: [
      'Existing NID Number or Form Number + Date of Birth',
      'Mobile number registered with NID for OTP',
      'For Correction: SSC Certificate / Birth Reg / Passport / Marriage Cert PDF (scanned clearly)',
      'Fee payment TrxID (for correction or lost card reissue)',
    ],
    stepByStepGuide: [
      'Determine service type: Download Copy, Correction, Lost Reissue, or New Voter.',
      'If Correction: scan all supporting proofs cleanly under 2 MB PDF using Scan Center or PDF Compressor.',
      'Pay exact fee via bKash/Nagad/Rocket (select NID fee payment menu with NID number).',
      'Submit application, save Tracking/Receipt PDF, and print NID front/back cleanly with ID Print Studio.',
    ],
    formFields: [
      ...STD_NAME_PHONE,
      { key: 'nidNo', label: 'NID / Form Number', placeholder: '10/13/17 digits or Form No' },
      { key: 'dob', label: 'Date of Birth', placeholder: 'DD-MM-YYYY' },
      { key: 'correctionNote', label: 'Correction Field (if any)', placeholder: 'Old -> New value' },
    ],
    relatedToolSlugs: ['id-print-studio', 'pdf-compressor', 'pdf-merger'],
  },
  {
    slug: 'bdris-birth-registration',
    name: 'Birth & Death Registration (BDRIS)',
    shortName: 'Birth Reg (BDRIS)',
    category: 'civil',
    officialUrl: 'https://bdris.gov.bd/',
    summary: 'Apply for new birth registration, verify 17-digit certificates, and submit correction requests.',
    keywords: ['bdris', 'birth', 'jonmo nibondhon', 'nibondhon', 'death', 'certificate', 'verify'],
    feeRange: 'BDT 25 - 100 government fee',
    paymentMethods: ['A-Challan / Union Parishad / Municipality Counter'],
    photoSpec: 'No online photo required; keep supporting PDFs ready.',
    signatureSpec: 'Printed application must be signed before Ward/UP submission.',
    requiredDocuments: [
      'Parent NID numbers AND online 17-digit Birth Registration Numbers (if required)',
      'EPI Vaccination Card / Hospital Discharge / School Certificate (for age proof)',
      'Holding tax / Utility bill receipt (for address proof)',
    ],
    stepByStepGuide: [
      'Choose New Application, Correction, or Verify Birth Registration.',
      'Enter Bengali and English names carefully — double check spelling with parent NID.',
      'Print the submitted application slip with Application ID and hand to customer for Ward/UP office.',
    ],
    formFields: [
      ...STD_NAME_PHONE,
      { key: 'bdrisNo', label: '17-Digit Birth Reg No.', placeholder: 'If verifying / correcting' },
      { key: 'dob', label: 'Date of Birth', placeholder: 'DD-MM-YYYY' },
      { key: 'appId', label: 'BDRIS Application ID', placeholder: 'Save slip ID' },
    ],
    relatedToolSlugs: ['pdf-merger', 'id-print-studio', 'bd-govt-job-photo-resizer'],
  },
  {
    slug: 'brta-bsp-driving',
    name: 'BRTA Service Portal (BSP — Driving License & Tax Token)',
    shortName: 'BRTA (BSP)',
    category: 'civil',
    officialUrl: 'https://bsp.brta.gov.bd/',
    summary: 'Learner license, smart driving license, fitness, tax token, and vehicle registration portal.',
    keywords: ['brta', 'bsp', 'driving', 'license', 'learner', 'tax token', 'vehicle', 'bike'],
    feeRange: 'BDT 518 (Learner) / varies by CC for Tax Token',
    paymentMethods: ['bKash', 'Nagad', 'Rocket', 'Sonali/BRTA Partner Banks'],
    photoSpec: '300x300 px JPG, max 150 KB',
    signatureSpec: '300x80 px JPG, max 60 KB',
    requiredDocuments: [
      'NID Card PDF scan (front & back on 1 page)',
      'Medical Certificate signed by registered MBBS doctor (PDF under 600 KB)',
      'Utility Bill PDF (for present address verification)',
      'Passport photo (300x300) and Signature (300x80)',
    ],
    stepByStepGuide: [
      'Scan NID, Medical Certificate, and Utility Bill as clean PDFs below 600 KB each.',
      'Register/login on BSP, fill learner application, upload documents, pay fee online.',
      'Download & print Learner Driving License PDF and Money Receipt.',
    ],
    formFields: [
      ...STD_NAME_PHONE,
      { key: 'nid', label: 'NID Number', placeholder: '10/13/17 digits' },
      { key: 'vehicleClass', label: 'License / Vehicle Class', placeholder: 'Motorcycle / Light / Both' },
    ],
    relatedToolSlugs: ['id-print-studio', 'bd-govt-job-photo-resizer', 'pdf-compressor'],
  },
  {
    slug: 'police-clearance-bd',
    name: 'Bangladesh Police Clearance Certificate',
    shortName: 'Police Clearance',
    category: 'civil',
    officialUrl: 'https://pcc.police.gov.bd/',
    summary: 'Official online application for Police Clearance Certificate (jobs abroad, visa, immigration).',
    keywords: ['police clearance', 'pcc', 'visa', 'clearance', 'abroad', 'passport'],
    feeRange: 'BDT 500 (A-Challan)',
    paymentMethods: ['A-Challan / Sonali Bank / EkPay'],
    photoSpec: 'No portrait needed online; scanned Passport & Challan PDF required.',
    signatureSpec: 'Signed passport biodata scan.',
    requiredDocuments: [
      'Valid Passport Biodata & Address page (first-class attested copy PDF)',
      'NID / Birth Registration Card PDF',
      'Treasury Challan (BDT 500) paid under exact PCC code',
      'Utility bill / Local Councilor certificate matching passport address',
    ],
    stepByStepGuide: [
      'Prepare clean PDF scans of attested Passport, NID, and BDT 500 Challan.',
      'Register on PCC portal, submit application under exact Thana/District, and print receipt.',
    ],
    formFields: [
      ...STD_NAME_PHONE,
      { key: 'passportNo', label: 'Passport Number', placeholder: 'e.g. A01234567' },
      { key: 'thana', label: 'Thana / Police Station', placeholder: 'Matches passport address' },
      { key: 'refNo', label: 'PCC Reference Number', placeholder: 'Save for tracking' },
    ],
    relatedToolSlugs: ['pdf-merger', 'pdf-compressor', 'id-print-studio'],
  },
  {
    slug: 'indian-visa-ivac',
    name: 'Indian Visa Application Center (IVAC BD)',
    shortName: 'Indian Visa (IVAC)',
    category: 'civil',
    officialUrl: 'https://www.ivacbd.com/',
    summary: 'Official visa fee payment, appointment info, and checklist hub for Indian Visa in Bangladesh.',
    keywords: ['indian visa', 'ivac', 'visa', 'medical visa', 'tourist visa', 'india'],
    feeRange: 'BDT 824 processing fee',
    paymentMethods: ['bKash', 'Nagad', 'Rocket', 'DBBL/Visa/MasterCard'],
    photoSpec: '2x2 inch (51x51 mm / 600x600 px) white background JPG, max 1 MB',
    signatureSpec: 'Not required online; sign printed form.',
    requiredDocuments: [
      'Valid Passport (6+ months validity) + Old Passports',
      'NID / Birth Certificate + Utility Bill Copy (last 3 months)',
      'Bank Statement (last 6 months) or Dollar Endorsement',
      '2x2 inch square photo (JPG & 2 hard copies)',
      'Profession proof / NOC / Trade License / Student ID / Medical invitation',
    ],
    stepByStepGuide: [
      'Resize square 2x2 inch white-background photo using Image Resizer / Passport Photo Sheet.',
      'Complete online visa form carefully, generate Web File Number (BGDDV...), and pay IVAC fee.',
      'Print application form, payment confirmation, and place all documents in customer Portal Pack.',
    ],
    formFields: [
      ...STD_NAME_PHONE,
      { key: 'passportNo', label: 'Passport Number', placeholder: 'Active passport' },
      { key: 'webFileNo', label: 'Web File Number', placeholder: 'BGDDV...' },
      { key: 'visaType', label: 'Visa Category', placeholder: 'Tourist / Medical / Business' },
    ],
    relatedToolSlugs: ['passport-photo-maker', 'bd-govt-job-photo-resizer', 'pdf-merger'],
  },
  {
    slug: 'bmet-amiprobashi',
    name: 'BMET Registration & Foreign Employment',
    shortName: 'BMET / Probashi',
    category: 'civil',
    officialUrl: 'http://www.old.bmet.gov.bd/',
    summary: 'Bureau of Manpower, Employment and Training guidance, clearance, and migration services.',
    keywords: ['bmet', 'probashi', 'amiprobashi', 'foreign', 'clearance', 'manpower', 'visa'],
    feeRange: 'BDT 300 - 3,500 (varies by clearance/training)',
    paymentMethods: ['EkPay / Mobile Banking'],
    photoSpec: 'Passport photo 300x300 px JPG',
    signatureSpec: 'Scan ready',
    requiredDocuments: [
      'Valid Passport + NID',
      'Training certificate / Visa copy / Employment contract (for clearance)',
    ],
    stepByStepGuide: [
      'Check exact service requirement (BMET Registration, PDO Training, or Smart Card Clearance) and prepare scans.',
    ],
    formFields: [
      ...STD_NAME_PHONE,
      { key: 'passportNo', label: 'Passport Number', placeholder: 'Active passport' },
      { key: 'country', label: 'Destination Country', placeholder: 'e.g. KSA / Malaysia / UAE' },
    ],
    relatedToolSlugs: ['id-print-studio', 'pdf-merger', 'passport-photo-maker'],
  },

  // --- FEES, TAX & LAND (6) ---
  {
    slug: 'ekpay-bill-fee',
    name: 'EkPay National Payment Gateway (Bills & Govt Fees)',
    shortName: 'EkPay',
    category: 'fees',
    officialUrl: 'https://ekpay.gov.bd/',
    summary: 'One-stop government platform to pay electricity, gas, water, education, and public service fees.',
    keywords: ['ekpay', 'fee', 'bill', 'payment', 'electricity', 'gas', 'water', 'porishodh'],
    feeRange: 'Depends on bill / fee amount',
    paymentMethods: ['bKash', 'Nagad', 'Rocket', 'Upay', 'Bank Cards'],
    photoSpec: 'Not required',
    signatureSpec: 'Not required',
    requiredDocuments: [
      'Service Provider / Biller Name (e.g. DESCO, BREB, DPDC, Titas, WASA)',
      'Customer Account / Meter / Bill Number',
      'Billing Month & Exact Payable Amount',
    ],
    stepByStepGuide: [
      'Search biller, enter account/bill number, confirm customer name and amount before paying.',
      'Download & print digital payment receipt and archive under customer folder.',
    ],
    formFields: [
      ...STD_NAME_PHONE,
      { key: 'biller', label: 'Service / Biller Name', placeholder: 'e.g. BREB / DPDC / Titas' },
      { key: 'billNo', label: 'Account / Meter / Bill No.', placeholder: 'Account reference' },
      { key: 'amount', label: 'Amount Paid & TrxID', placeholder: 'BDT amount + TrxID' },
    ],
    relatedToolSlugs: ['shop-cash-memo', 'pdf-merger'],
  },
  {
    slug: 'a-challan-treasury',
    name: 'A-Challan (Automated Treasury Challan)',
    shortName: 'A-Challan',
    category: 'fees',
    officialUrl: 'https://ibas.finance.gov.bd/acs/general/sales',
    summary: 'Official government automated challan for e-Passport, VAT, Tax, Police Clearance, and govt fees.',
    keywords: ['achallan', 'a-challan', 'challan', 'treasury', 'fee', 'passport fee', 'sonali'],
    feeRange: 'Exact statutory government fee',
    paymentMethods: ['bKash', 'Nagad', 'Rocket', 'Internet Banking', 'Sonali Bank Counter'],
    photoSpec: 'Not required',
    signatureSpec: 'Not required',
    requiredDocuments: [
      'Exact Service Category / Organization & Economic Code',
      'Applicant NID Number, Name & Mobile Number',
      'Exact Fee Amount (e.g. BDT 4,025 / 5,750 / 500)',
    ],
    stepByStepGuide: [
      'Select service category (e.g. Passport Fee, Police Clearance, Court Fee).',
      'Verify NID fetches exact name, pay online or print bank slip, and save final PDF Challan.',
    ],
    formFields: [
      ...STD_NAME_PHONE,
      { key: 'nid', label: 'Payer NID Number', placeholder: '10/13/17 digits' },
      { key: 'serviceType', label: 'Challan Purpose / Code', placeholder: 'e.g. e-Passport 48p 10y' },
      { key: 'challanNo', label: 'Challan Number & Date', placeholder: 'Save after payment' },
    ],
    relatedToolSlugs: ['pdf-merger', 'shop-cash-memo'],
  },
  {
    slug: 'nbr-etin-portal',
    name: 'NBR e-TIN Registration & Certificate',
    shortName: 'e-TIN (NBR)',
    category: 'fees',
    officialUrl: 'https://secure.incometax.gov.bd/',
    summary: 'Register new 12-digit Taxpayer Identification Number (e-TIN) and download official certificate.',
    keywords: ['etin', 'e-tin', 'tin', 'tax', 'nbr', 'income tax', 'certificate'],
    feeRange: 'Free government registration',
    paymentMethods: ['Free'],
    photoSpec: 'Not required',
    signatureSpec: 'Not required',
    requiredDocuments: [
      'NID Card (exact Name, DOB, Father/Mother Name)',
      'Active Mobile Number for OTP',
      'Present & Permanent Address + Business/Profession info',
    ],
    stepByStepGuide: [
      'Create account with active mobile OTP, select taxpayer status (Individual BD).',
      'Enter NID & Date of Birth, verify auto-filled identity, and submit to generate 12-digit e-TIN.',
      'Download e-TIN Certificate PDF and save login credentials in customer folder.',
    ],
    formFields: [
      ...STD_NAME_PHONE,
      { key: 'nid', label: 'NID Number', placeholder: '10/13/17 digits' },
      { key: 'tinNo', label: '12-Digit e-TIN Number', placeholder: 'Generated after submit' },
    ],
    relatedToolSlugs: ['id-print-studio', 'pdf-merger'],
  },
  {
    slug: 'nbr-ereturn-tax',
    name: 'NBR e-Return (Online Income Tax Return)',
    shortName: 'e-Return',
    category: 'fees',
    officialUrl: 'https://etaxnbr.gov.bd/',
    summary: 'Official online income tax return filing, zero-return submission, and acknowledgement receipt.',
    keywords: ['ereturn', 'e-return', 'tax return', 'nbr', 'aykor', 'acknowledgement'],
    feeRange: 'Free filing (plus payable tax if above threshold)',
    paymentMethods: ['A-Challan / bKash / Nagad / Bank'],
    photoSpec: 'Not required',
    signatureSpec: 'Not required',
    requiredDocuments: [
      '12-digit e-TIN Certificate & Registered Mobile Number (biometric match)',
      'Salary / Bank Interest / Rental / Business Income Summary',
      'Investment proofs (DPS, Sanchayapatra, Insurance) if claiming rebate',
    ],
    stepByStepGuide: [
      'Register/login on etaxnbr.gov.bd with e-TIN & biometric mobile number.',
      'Fill income, expenditure, assets & liabilities carefully (or Zero Return if eligible).',
      'Submit and print both Tax Certificate and Acknowledgement Slip PDF.',
    ],
    formFields: [
      ...STD_NAME_PHONE,
      { key: 'tinNo', label: '12-Digit e-TIN', placeholder: 'Taxpayer TIN' },
      { key: 'taxYear', label: 'Assessment Year', placeholder: 'e.g. 2026-2027' },
    ],
    relatedToolSlugs: ['pdf-merger', 'shop-cash-memo'],
  },
  {
    slug: 'ldtax-land-khajna',
    name: 'Land Development Tax (LDTax / Khajna)',
    shortName: 'LDTax / Khajna',
    category: 'fees',
    officialUrl: 'https://ldtax.gov.bd/',
    summary: 'Online land tax (khajna) payment portal and official Dakhila receipt download.',
    keywords: ['land', 'khajna', 'ldtax', 'dakhila', 'jomi', 'porcha', 'khatian'],
    feeRange: 'Based on land area & type',
    paymentMethods: ['EkPay / bKash / Nagad / Rocket / Bank'],
    photoSpec: 'Not required',
    signatureSpec: 'Not required',
    requiredDocuments: [
      'Owner NID Card & Mobile Number',
      'Mouza, JL No., Khatian No., Dag No., and Land Area',
      'Previous Khajna Dakhila / Deed copy PDF',
    ],
    stepByStepGuide: [
      'Register citizen profile with NID + mobile, add holding/khatian info, wait for AC Land/Naib approval.',
      'Once holding is approved, pay calculated khajna via EkPay and print verified QR Dakhila PDF.',
    ],
    formFields: [
      ...STD_NAME_PHONE,
      { key: 'nid', label: 'Landowner NID', placeholder: '10/13/17 digits' },
      { key: 'khatian', label: 'Mouza / Khatian / Holding No.', placeholder: 'Record land info' },
    ],
    relatedToolSlugs: ['pdf-merger', 'id-print-studio'],
  },
  {
    slug: 'emutation-land',
    name: 'e-Mutation (Namjari) & e-Porcha Land Portal',
    shortName: 'e-Mutation / Porcha',
    category: 'fees',
    officialUrl: 'https://mutation.land.gov.bd/',
    summary: 'Online land ownership mutation (namjari), khatian application, and case tracking portal.',
    keywords: ['mutation', 'namjari', 'land', 'porcha', 'khatian', 'dlrms', 'jomi'],
    feeRange: 'BDT 20 app + BDT 50 notice + BDT 1,100 DCR',
    paymentMethods: ['EkPay / bKash / Nagad / Rocket / Upay'],
    photoSpec: 'Applicant passport photo JPG (under 300 KB)',
    signatureSpec: 'Applicant signature JPG',
    requiredDocuments: [
      'Applicant photo & signature JPG',
      'Registered Deed (Dolil) scanned PDF',
      'Previous Khatian / CS, SA, RS, BS Porcha PDF',
      'Up-to-date Khajna Dakhila PDF & Inheritance Certificate (if applicable)',
    ],
    stepByStepGuide: [
      'Scan all deeds and khatians clearly and compress each PDF under portal size limit.',
      'Submit e-Mutation application, pay BDT 70 initial fee, and print Tracking Copy with Application ID.',
      'Save Tracking ID so customer can check hearing date and pay BDT 1,100 DCR after approval.',
    ],
    formFields: [
      ...STD_NAME_PHONE,
      { key: 'nid', label: 'Applicant NID', placeholder: '10/13/17 digits' },
      { key: 'deedNo', label: 'Deed / Khatian No.', placeholder: 'Sub-registry & Mouza' },
      { key: 'appId', label: 'Mutation Application ID', placeholder: 'Save for tracking' },
    ],
    relatedToolSlugs: ['pdf-compressor', 'pdf-merger', 'bd-govt-job-photo-resizer'],
  },

  // --- EDUCATION BOARDS & RESULTS (5) ---
  {
    slug: 'education-board-results',
    name: 'Education Board Results (SSC / HSC / JSC)',
    shortName: 'Board Results',
    category: 'education',
    officialUrl: 'http://www.educationboardresults.gov.bd/',
    summary: 'Official Ministry of Education result lookup for SSC, HSC, Dakhil, Alim, and Vocational exams.',
    keywords: ['result', 'ssc', 'hsc', 'jsc', 'dakhil', 'alim', 'board', 'marksheet'],
    feeRange: 'Free',
    paymentMethods: ['Free'],
    photoSpec: 'Not required',
    signatureSpec: 'Not required',
    requiredDocuments: [
      'Examination Type (SSC / HSC / JSC)',
      'Passing Year & Education Board Name',
      '6-Digit Roll Number & 10-Digit Registration Number',
    ],
    stepByStepGuide: [
      'Select Exam, Year, Board, enter Roll & Reg No., solve simple addition security question.',
      'Print result sheet directly or save PDF into customer folder.',
    ],
    formFields: [
      ...STD_NAME_PHONE,
      { key: 'examBoard', label: 'Exam / Year / Board', placeholder: 'e.g. SSC 2026 Dhaka' },
      { key: 'rollReg', label: 'Roll & Registration Number', placeholder: 'Roll / Reg' },
    ],
    relatedToolSlugs: ['pdf-merger', 'shop-cash-memo'],
  },
  {
    slug: 'eboard-results-marksheet',
    name: 'Web-Based Results with Full Marksheet',
    shortName: 'Marksheet Lookup',
    category: 'education',
    officialUrl: 'https://eboardresults.com/v2/home',
    summary: 'Individual full marksheet with subject-wise numbers, institution result sheets, and analytics.',
    keywords: ['eboardresults', 'marksheet', 'ssc marksheet', 'hsc marksheet', 'result', 'number'],
    feeRange: 'Free',
    paymentMethods: ['Free'],
    photoSpec: 'Not required',
    signatureSpec: 'Not required',
    requiredDocuments: [
      'Exam, Year, Board, Roll Number & Registration Number (for individual marksheet)',
      'Or EIIN Number (for full college/school result sheet)',
    ],
    stepByStepGuide: [
      'Choose Individual Result, enter Roll + Reg No. to view full subject-wise marksheet.',
      'Save printed PDF copy for admission or job archive.',
    ],
    formFields: [
      ...STD_NAME_PHONE,
      { key: 'rollReg', label: 'Roll & Reg / EIIN', placeholder: 'Roll + Reg or EIIN' },
    ],
    relatedToolSlugs: ['pdf-merger'],
  },
  {
    slug: 'dhaka-education-board',
    name: 'Dhaka Education Board Portal & Notices',
    shortName: 'Dhaka Board',
    category: 'education',
    officialUrl: 'https://dhakaeducationboard.gov.bd/',
    summary: 'Official board circulars, re-scrutiny (board challenge), certificate correction & registration portal.',
    keywords: ['dhaka board', 'education board', 'board challenge', 'rescrutiny', 'correction'],
    feeRange: 'BDT 125 - 600 (depending on service)',
    paymentMethods: ['Sonali Seba / Teletalk'],
    photoSpec: 'Supporting PDFs under 2 MB',
    signatureSpec: 'Principal/Headmaster forwarding required for corrections.',
    requiredDocuments: [
      'SSC/HSC Registration Card & Admit Card',
      'Institution EIIN & Forwarding Letter (for name/age correction)',
    ],
    stepByStepGuide: [
      'Check latest board notice or open Sonali Seba / E-SIF tab for form fill-up and correction.',
    ],
    formFields: [
      ...STD_NAME_PHONE,
      { key: 'eiin', label: 'School / College EIIN', placeholder: '6-digit EIIN' },
      { key: 'rollReg', label: 'Roll & Reg No.', placeholder: 'Student Roll / Reg' },
    ],
    relatedToolSlugs: ['pdf-compressor', 'pdf-merger'],
  },
  {
    slug: 'nu-results-services',
    name: 'National University (NU) Results & Services',
    shortName: 'NU Results',
    category: 'education',
    officialUrl: 'http://www.nu.ac.bd/results/',
    summary: 'Honours, Degree, Masters exam results, provisional certificates, and transcript notices.',
    keywords: ['nu result', 'honours result', 'degree result', 'masters result', 'national university'],
    feeRange: 'Free (Results) / fee for Certificates',
    paymentMethods: ['Sonali Bank / Mobile Banking'],
    photoSpec: 'Not required for result check',
    signatureSpec: 'Required on certificate forms',
    requiredDocuments: [
      'NU Exam Roll & Registration Number',
      'Exam Year (1st/2nd/3rd/4th Year or Consolidated)',
    ],
    stepByStepGuide: [
      'Select Honours / Degree / Masters, enter Registration No. & Exam Year, and print result PDF.',
    ],
    formFields: [
      ...STD_NAME_PHONE,
      { key: 'nuReg', label: 'NU Registration No. & Year', placeholder: '11-digit reg no.' },
    ],
    relatedToolSlugs: ['pdf-merger'],
  },
  {
    slug: 'shed-stipend-portal',
    name: 'PM Education Assistance Trust / Stipend Portal',
    shortName: 'Stipend (Upobritti)',
    category: 'education',
    officialUrl: 'https://www.pmeat.gov.bd/',
    summary: 'Secondary, higher secondary, and degree student scholarship & stipend (upobritti) notices.',
    keywords: ['upobritti', 'stipend', 'scholarship', 'pmeat', 'student', 'hsp'],
    feeRange: 'Free',
    paymentMethods: ['Direct to Student MFS (bKash / Nagad / Rocket)'],
    photoSpec: 'Passport photo 300x300 px JPG',
    signatureSpec: 'Student & Guardian signature scan',
    requiredDocuments: [
      'Student 17-digit Birth Registration Number',
      'Father & Mother NID Numbers',
      'Active mobile banking account (bKash/Nagad/Rocket) matching guardian NID',
      'Institution recommendation letter / EIIN',
    ],
    stepByStepGuide: [
      'Verify mobile banking number is registered under the exact NID listed on the stipend form.',
      'Submit form before college deadline and print confirmation slip.',
    ],
    formFields: [
      ...STD_NAME_PHONE,
      { key: 'birthReg', label: 'Student 17-Digit Birth Reg', placeholder: 'BDRIS number' },
      { key: 'mfs', label: 'bKash/Nagad Number & Owner NID', placeholder: 'Guardian account' },
    ],
    relatedToolSlugs: ['bd-govt-job-photo-resizer', 'passport-photo-maker', 'pdf-merger'],
  },
];

export function searchBdPortals(
  query: string,
  category: BdPortalCategory | 'all' = 'all',
): BdPortalItem[] {
  const q = query.trim().toLowerCase();
  return BD_PORTALS.filter((item) => {
    if (category !== 'all' && item.category !== category) return false;
    if (!q) return true;
    const hay = [
      item.name,
      item.shortName,
      item.summary,
      item.officialUrl,
      item.category,
      ...item.keywords,
      ...item.requiredDocuments,
    ]
      .join(' ')
      .toLowerCase();
    return q.split(/\s+/).every((part) => hay.includes(part));
  });
}

export function getBdPortalBySlug(slug: string): BdPortalItem | undefined {
  return BD_PORTALS.find((p) => p.slug === slug);
}

const CUSTOM_PORTALS_KEY = 'twi:bd-custom-portals';

export interface CustomBdPortalInput {
  name: string;
  category: BdPortalCategory;
  officialUrl: string;
  summary?: string;
  feeRange?: string;
  photoSpec?: string;
  signatureSpec?: string;
  requiredDocuments?: string[];
}

export function loadCustomBdPortals(): BdPortalItem[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(CUSTOM_PORTALS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter(
          (item): item is BdPortalItem =>
            Boolean(item && typeof item.slug === 'string' && typeof item.name === 'string' && typeof item.officialUrl === 'string'),
        )
      : [];
  } catch {
    return [];
  }
}

export function getAllBdPortals(): BdPortalItem[] {
  return [...loadCustomBdPortals(), ...BD_PORTALS];
}

export function saveCustomBdPortal(input: CustomBdPortalInput): BdPortalItem {
  const cleanName = input.name.trim();
  let cleanUrl = input.officialUrl.trim();
  if (!/^https?:\/\//i.test(cleanUrl)) {
    cleanUrl = `https://${cleanUrl}`;
  }
  const baseSlug = cleanName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36) || 'website';
  const existing = loadCustomBdPortals();
  const slug = `custom-${baseSlug}-${Date.now().toString(36).slice(-4)}`;
  const docs = (input.requiredDocuments ?? [])
    .map((d) => d.trim())
    .filter(Boolean);

  const item: BdPortalItem = {
    slug,
    name: cleanName,
    shortName: cleanName.slice(0, 22),
    category: input.category,
    officialUrl: cleanUrl,
    summary: input.summary?.trim() || `Custom shop portal added for ${cleanName}.`,
    keywords: [cleanName.toLowerCase(), input.category, 'custom'],
    feeRange: input.feeRange?.trim() || 'Check official website',
    paymentMethods: ['bKash', 'Nagad', 'Rocket', 'Bank'],
    photoSpec: input.photoSpec?.trim() || 'Standard passport photo (300x300 px JPG) if requested.',
    signatureSpec: input.signatureSpec?.trim() || 'Signature (300x80 px JPG) if requested.',
    requiredDocuments: docs.length > 0 ? docs : ['NID / Birth Registration Certificate', 'Active mobile number for OTP'],
    stepByStepGuide: [
      `Open ${cleanUrl} in your browser.`,
      'Collect and tick every required document in the checklist.',
      'Save customer files into the Portal Staging Pack for instant Ctrl+V upload.',
    ],
    formFields: [
      ...STD_NAME_PHONE,
      { key: 'referenceId', label: 'Application / Reference ID', placeholder: 'Save after submit' },
      { key: 'notes', label: 'Notes / Login Details', placeholder: 'Any extra portal info', source: 'notes' },
    ],
    relatedToolSlugs: ['passport-photo-maker', 'bd-govt-job-photo-resizer', 'pdf-merger'],
    isCustom: true,
  };

  try {
    localStorage.setItem(CUSTOM_PORTALS_KEY, JSON.stringify([item, ...existing]));
  } catch {
    // ignore storage errors
  }
  return item;
}

export function deleteCustomBdPortal(slug: string): void {
  const next = loadCustomBdPortals().filter((p) => p.slug !== slug);
  try {
    localStorage.setItem(CUSTOM_PORTALS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export function getAnyBdPortalBySlug(slug: string): BdPortalItem | undefined {
  return getAllBdPortals().find((p) => p.slug === slug);
}

export function searchAllBdPortals(
  query: string,
  category: BdPortalCategory | 'all' = 'all',
): BdPortalItem[] {
  const q = query.trim().toLowerCase();
  return getAllBdPortals().filter((item) => {
    if (category !== 'all' && item.category !== category) return false;
    if (!q) return true;
    const hay = [
      item.name,
      item.shortName,
      item.summary,
      item.officialUrl,
      item.category,
      ...item.keywords,
      ...item.requiredDocuments,
    ]
      .join(' ')
      .toLowerCase();
    return q.split(/\s+/).every((part) => hay.includes(part));
  });
}
