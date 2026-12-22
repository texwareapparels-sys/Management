import { WebsiteContentSettings, WebsiteThemePreset } from '../types';

export const WEBSITE_IMAGE_PRESETS = [
  { label: 'ফ্যাক্টরি প্রোডাকশন ফ্লোর (হিরো)', url: '/images/site/hero-factory.jpg' },
  { label: 'কারখানা ও অফিস ভবন', url: '/images/site/about-facility.jpg' },
  { label: 'নিটওয়্যার ও টি-শার্ট/পোলো', url: '/images/site/product-knitwear.jpg' },
  { label: 'ওভেন শার্ট ও ডেনিম', url: '/images/site/product-woven.jpg' },
  { label: 'প্যাকেজিং, কার্টন ও ট্রিমস', url: '/images/site/product-packaging.jpg' },
  { label: 'কোয়ালিটি ও কর্মপরিবেশ ফ্লোর', url: '/images/site/sustainability-floor.jpg' },
];

export const WEBSITE_THEME_PRESETS: Record<
  WebsiteThemePreset,
  {
    label: string;
    primaryBg: string;
    primaryHover: string;
    accentBg: string;
    accentHover: string;
    accentText: string;
    eyebrowDark: string;
    scrimFrom: string;
    scrimVia: string;
    scrimTo: string;
    borderDark: string;
    swatch: string;
  }
> = {
  navy: {
    label: 'ডিপ নেভি (কর্পোরেট)',
    primaryBg: 'bg-[#08142E]',
    primaryHover: 'hover:bg-[#132856]',
    accentBg: 'bg-[#1D4ED8]',
    accentHover: 'hover:bg-blue-600',
    accentText: 'text-blue-700',
    eyebrowDark: 'text-sky-300',
    scrimFrom: 'from-[#08142E]/95',
    scrimVia: 'via-[#08142E]/82',
    scrimTo: 'to-[#08142E]/45',
    borderDark: 'border-[#162752]',
    swatch: '#08142E',
  },
  teal: {
    label: 'ডিপ টিল (মডার্ন টেক্সটাইল)',
    primaryBg: 'bg-[#0A2E36]',
    primaryHover: 'hover:bg-[#11444F]',
    accentBg: 'bg-[#0F766E]',
    accentHover: 'hover:bg-teal-600',
    accentText: 'text-teal-700',
    eyebrowDark: 'text-teal-300',
    scrimFrom: 'from-[#0A2E36]/95',
    scrimVia: 'via-[#0A2E36]/82',
    scrimTo: 'to-[#0A2E36]/45',
    borderDark: 'border-[#154854]',
    swatch: '#0F766E',
  },
  slate: {
    label: 'চারকোল স্লেট (ইন্ডাস্ট্রিয়াল)',
    primaryBg: 'bg-[#0F172A]',
    primaryHover: 'hover:bg-[#1E293B]',
    accentBg: 'bg-[#334155]',
    accentHover: 'hover:bg-slate-600',
    accentText: 'text-slate-700',
    eyebrowDark: 'text-slate-300',
    scrimFrom: 'from-[#0F172A]/95',
    scrimVia: 'via-[#0F172A]/82',
    scrimTo: 'to-[#0F172A]/45',
    borderDark: 'border-[#1E293B]',
    swatch: '#1E293B',
  },
  emerald: {
    label: 'ফরেস্ট গ্রিন (ইকো-গার্মেন্টস)',
    primaryBg: 'bg-[#062C22]',
    primaryHover: 'hover:bg-[#0D4536]',
    accentBg: 'bg-[#047857]',
    accentHover: 'hover:bg-emerald-600',
    accentText: 'text-emerald-700',
    eyebrowDark: 'text-emerald-300',
    scrimFrom: 'from-[#062C22]/95',
    scrimVia: 'via-[#062C22]/82',
    scrimTo: 'to-[#062C22]/45',
    borderDark: 'border-[#0F4C3C]',
    swatch: '#047857',
  },
};

export const DEFAULT_WEBSITE_CONTENT: WebsiteContentSettings = {
  brandName: 'টেক্স ওয়ার অ্যাপারেলস',
  brandSubtitle: 'রপ্তানিমুখী তৈরি পোশাক ও এক্সেসরিজ উৎপাদন প্রতিষ্ঠান',
  logoUrl: '/logo.png',
  establishedYear: '২০২২',
  siteTitle: 'টেক্স ওয়ার অ্যাপারেলস — তৈরি পোশাক ও গার্মেন্টস উৎপাদন প্রতিষ্ঠান',
  siteDescription:
    'আধুনিক প্রোডাকশন লাইন, কঠোর মান নিয়ন্ত্রণ এবং সময়নিষ্ঠ ডেলিভারির মাধ্যমে আমরা দেশি ও আন্তর্জাতিক ক্রেতাদের জন্য নির্ভরযোগ্য পোশাক ও প্যাকেজিং সমাধান প্রদান করি।',
  themePreset: 'navy',

  // Top Announcement Bar
  showAnnouncementBar: false,
  announcementText: '',
  announcementLinkLabel: 'বিস্তারিত দেখুন',
  announcementLinkUrl: '#contact',

  // Entry / Refresh Announcement Notice Popup
  showAnnouncementPopup: false,
  announcementPopupEveryRefresh: true,
  announcementPopupBadge: 'গুরুত্বপূর্ণ নোটিশ',
  announcementPopupDate: '',
  announcementPopupTitle: '',
  announcementPopupMessage: '',
  announcementPopupImageUrl: '',
  showAnnouncementPopupImage: true,
  announcementPopupButtonLabel: '',
  announcementPopupButtonUrl: '',
  announcementPopupCloseLabel: 'বন্ধ করুন',

  // Header Navigation
  navAboutLabel: 'আমাদের সম্পর্কে',
  navProductsLabel: 'পণ্য ও সেবা',
  navSustainabilityLabel: 'সক্ষমতা',
  navGalleryLabel: 'গ্যালারি',
  navContactLabel: 'যোগাযোগ',
  headerCtaLabel: 'যোগাযোগ করুন',
  headerCtaTarget: '#contact',
  showHeaderCta: true,
  adminLoginButtonLabel: 'অ্যাডমিন লগইন',
  showAdminLoginButton: false,

  // Section Visibility
  showHeroSection: true,
  showMetricsSection: true,
  showAboutSection: true,
  showManagementSection: true,
  showTeamSection: true,
  showProductsSection: true,
  showGallerySection: false,
  showSustainabilitySection: true,
  showCertificationsSection: true,
  showClientsSection: true,
  showContactSection: true,
  showInquiryForm: true,
  showInstallAppLink: true,

  // Content & Image Protection (Anti-Download & Anti-Screenshot)
  protectContent: true,
  blockScreenshots: true,
  blockPrint: true,
  showImageWatermark: false,
  imageWatermarkText: '© texwareofficial.store',
  showProtectionNotice: true,
  protectionNoticeText: 'এই ওয়েবসাইটের ছবি ও তথ্য সংরক্ষিত — স্ক্রিনশট, ডাউনলোড বা কপি করা নিষিদ্ধ।',

  // Standalone Image Visibility
  showLogo: true,
  showHeroImage: true,
  showAboutImage: true,
  showManagementImage: true,
  showSustainabilityImage: true,

  // Hero
  heroEyebrow: 'টেক্স ওয়ার অ্যাপারেলস · বাংলাদেশ',
  heroTitle: 'মানসম্মত তৈরি পোশাক ও গার্মেন্টস উৎপাদনে আপনার বিশ্বস্ত অংশীদার',
  heroSubtitle:
    'আধুনিক প্রোডাকশন লাইন, কঠোর মান নিয়ন্ত্রণ এবং সময়নিষ্ঠ ডেলিভারির মাধ্যমে আমরা দেশি ও আন্তর্জাতিক ক্রেতাদের জন্য নির্ভরযোগ্য পোশাক ও প্যাকেজিং সমাধান প্রদান করি। এই ড্যাশবোর্ডের সকল তথ্য অ্যাডমিন প্যানেল থেকে যেকোনো সময় পরিবর্তন করা যাবে।',
  heroPrimaryCta: 'পণ্য ও অর্ডার তথ্য জানুন',
  heroPrimaryCtaTarget: '#contact',
  heroSecondaryCta: 'অনলাইন নিয়োগ আবেদন',
  heroSecondaryCtaTarget: '/apply',
  heroImageUrl: '/images/site/hero-factory.jpg',

  // Metrics
  metrics: [
    {
      id: 'm1',
      value: '—',
      label: 'প্রতিষ্ঠার সাল',
      sublabel: 'অ্যাডমিন থেকে আপডেট করুন',
    },
    {
      id: 'm2',
      value: '—',
      label: 'মাসিক উৎপাদন সক্ষমতা',
      sublabel: 'পিস / মাস (এডিটযোগ্য)',
    },
    {
      id: 'm3',
      value: '—',
      label: 'দক্ষ জনবল ও কর্মী',
      sublabel: 'মোট কর্মী সংখ্যা',
    },
    {
      id: 'm4',
      value: '—',
      label: 'সময়মতো ডেলিভারি',
      sublabel: 'অর্ডার ডেলিভারি হার',
    },
  ],

  // About
  aboutEyebrow: 'প্রতিষ্ঠান পরিচিতি',
  aboutTitle: 'আমাদের প্রতিষ্ঠান সম্পর্কে',
  aboutDescription:
    'টেক্স ওয়ার অ্যাপারেলস একটি আধুনিক ও কমপ্লায়েন্স-বান্ধব পোশাক প্রস্তুতকারক প্রতিষ্ঠান। আমরা নিটওয়্যার, ওভেন, ডেনিম এবং সংশ্লিষ্ট গার্মেন্টস এক্সেসরিজ ও প্যাকেজিং উৎপাদনে সর্বোচ্চ মান ও পেশাদারিত্ব বজায় রাখি।',
  aboutSecondaryDescription:
    'এই পরিচিতি অংশের লেখা, কারখানার বিবরণ, প্রতিষ্ঠার ইতিহাস এবং ছবি আপনি অ্যাডমিন প্যানেলের "ওয়েবসাইট ও কন্টেন্ট" ট্যাব থেকে সরাসরি সম্পাদনা করতে পারবেন।',
  aboutImageUrl: '/images/site/about-facility.jpg',
  missionTitle: 'আমাদের লক্ষ্য (Mission)',
  missionText:
    'সঠিক মান, নিরাপদ কর্মপরিবেশ ও সময়মতো শিপমেন্ট নিশ্চিত করে ক্রেতাদের জন্য একক ও নির্ভরযোগ্য সোর্সিং অংশীদার হওয়া।',
  visionTitle: 'আমাদের ভবিষ্যৎ পরিকল্পনা (Vision)',
  visionText:
    'আধুনিক প্রযুক্তি, টেকসই উৎপাদন এবং দক্ষ মানবসম্পদ উন্নয়নের মাধ্যমে দেশের পোশাক খাতে একটি আস্থাভাজন ব্র্যান্ড হিসেবে এগিয়ে যাওয়া।',

  // Management Message (Owner / MD) + Team Members (Managers, Supervisors, Officers)
  managementEyebrow: 'পরিচালনা পর্ষদ ও নেতৃত্ব',
  managementTitle: 'প্রতিষ্ঠানের স্বত্বাধিকারী / ব্যবস্থাপনা পরিচালকের বার্তা',
  managementLeaderName: 'নাম যোগ করুন',
  managementLeaderRole: 'স্বত্বাধিকারী ও ব্যবস্থাপনা পরিচালক',
  managementMessage:
    'আমাদের মূল লক্ষ্য গুণগত মান, সময়নিষ্ঠতা এবং শ্রমিকদের নিরাপদ কর্মপরিবেশ নিশ্চিত করা। আপনার প্রতিষ্ঠানের নিজস্ব বার্তা ও মালিকের ছবি অ্যাডমিন প্যানেল থেকে যুক্ত করুন।',
  managementImageUrl: '',
  teamSectionEyebrow: 'আমাদের দায়িত্বশীল টিম',
  teamSectionTitle: 'ম্যানেজমেন্ট ও কর্মকর্তাবৃন্দ',
  teamSectionSubtitle:
    'মালিক ছাড়াও ম্যানেজার, প্রোডাকশন ইনচার্জ ও অন্যান্য দায়িত্বশীলদের ছবি ও পরিচিতি এখান থেকে সাজিয়ে রাখুন।',
  teamMembers: [
    {
      id: 'tm1',
      name: 'ম্যানেজারের নাম যোগ করুন',
      role: 'ফ্যাক্টরি ম্যানেজার',
      department: 'প্রশাসন ও পরিচালনা',
      phone: '',
      email: '',
      bio: 'প্রতিদিনের উৎপাদন পরিকল্পনা, কর্মী সমন্বয় ও সময়মতো ডেলিভারি নিশ্চিত করেন।',
      photoUrl: '',
    },
    {
      id: 'tm2',
      name: 'প্রোডাকশন ম্যানেজারের নাম',
      role: 'প্রোডাকশন ম্যানেজার',
      department: 'উৎপাদন বিভাগ',
      phone: '',
      email: '',
      bio: 'কাটিং, সুইং ও ফিনিশিং লাইনের দক্ষতা এবং মান নিয়ন্ত্রণ তদারকি করেন।',
      photoUrl: '',
    },
    {
      id: 'tm3',
      name: 'ইনচার্জের নাম যোগ করুন',
      role: 'কোয়ালিটি ও কমপ্লায়েন্স ইনচার্জ',
      department: 'কোয়ালিটি কন্ট্রোল',
      phone: '',
      email: '',
      bio: 'পণ্যের গুণগত মান পরীক্ষা, নিরাপত্তা ও কমপ্লায়েন্স মানদণ্ড নিশ্চিত করেন।',
      photoUrl: '',
    },
  ],

  // Products
  productsEyebrow: 'পণ্য ও উৎপাদন বিভাগ',
  productsSectionTitle: 'আমাদের পণ্য ও উৎপাদন বিভাগ',
  productsSectionSubtitle:
    'ক্রেতার চাহিদা অনুযায়ী কাস্টম ডিজাইন, ফেব্রিক নির্বাচন, মান পরীক্ষা ও নিরাপদ প্যাকেজিং। অ্যাডমিন প্যানেল থেকে নতুন পণ্য যোগ বা সম্পাদনা করুন।',
  productsAllFilterLabel: 'সবগুলো',
  productQuoteButtonLabel: 'কোটেশন ও তথ্য চান',
  productsEmptyText:
    'এই বিভাগে এখনো কোনো পণ্য যুক্ত করা হয়নি। অ্যাডমিন প্যানেল থেকে নতুন পণ্য যোগ করুন।',
  products: [
    {
      id: 'p1',
      title: 'নিটওয়্যার ও কটন পোলো / টি-শার্ট',
      category: 'নিটওয়্যার',
      description:
        'কম্বড কটন জার্সি, পিকে পোলো, রাউন্ড-নেক টি-শার্ট এবং ক্যাজুয়াল অ্যাকটিভওয়্যার। কাস্টম জিএসএম ও কালার অপশনে উৎপাদনযোগ্য।',
      imageUrl: '/images/site/product-knitwear.jpg',
      moq: 'অ্যাডমিন থেকে সেট করুন',
      leadTime: 'অর্ডার অনুযায়ী',
    },
    {
      id: 'p2',
      title: 'ওভেন শার্ট ও ডেনিম গার্মেন্টস',
      category: 'ওভেন ও ডেনিম',
      description:
        'ফরমাল ও ক্যাজুয়াল অক্সফোর্ড শার্ট, টুইল প্যান্ট এবং স্ট্রাকচার্ড ডেনিম জ্যাকেট—সুনিপুণ সেলাই ও আধুনিক ওয়াশ ফিনিশিংসহ।',
      imageUrl: '/images/site/product-woven.jpg',
      moq: 'অ্যাডমিন থেকে সেট করুন',
      leadTime: 'অর্ডার অনুযায়ী',
    },
    {
      id: 'p3',
      title: 'প্যাকেজিং, কার্টন ও গার্মেন্টস ট্রিমস',
      category: 'প্যাকেজিং ও ট্রিমস',
      description:
        'এক্সপোর্ট কার্টন, পলিব্যাগ, ওভেন ও প্রিন্টেড লেবেল, হ্যাং ট্যাগ, টুইল টেপ ও সুইং থ্রেডসহ সম্পূর্ণ প্যাকেজিং সলিউশন।',
      imageUrl: '/images/site/product-packaging.jpg',
      moq: 'অ্যাডমিন থেকে সেট করুন',
      leadTime: 'অর্ডার অনুযায়ী',
    },
  ],

  // Gallery
  galleryEyebrow: 'ফটো গ্যালারি',
  gallerySectionTitle: 'কারখানা ও উৎপাদন পরিবেশের ঝলক',
  gallerySectionSubtitle:
    'আমাদের প্রোডাকশন ফ্লোর, মান নিয়ন্ত্রণ ব্যবস্থা ও প্যাকিং ইউনিটের ছবি অ্যাডমিন প্যানেল থেকে যুক্ত করুন।',
  galleryItems: [
    {
      id: 'g1',
      title: 'প্রোডাকশন ফ্লোর',
      caption: 'আধুনিক সুইং লাইন ও সুশৃঙ্খল কর্মপরিবেশ',
      imageUrl: '/images/site/hero-factory.jpg',
    },
    {
      id: 'g2',
      title: 'কোয়ালিটি ও ফিনিশিং',
      caption: 'প্রতিটি ধাপে নিখুঁত মান পরীক্ষা ও প্যাকিং',
      imageUrl: '/images/site/sustainability-floor.jpg',
    },
    {
      id: 'g3',
      title: 'প্যাকেজিং ও ট্রিমস',
      caption: 'এক্সপোর্ট মানের কার্টন ও গার্মেন্টস এক্সেসরিজ',
      imageUrl: '/images/site/product-packaging.jpg',
    },
  ],

  // Sustainability
  sustainabilityEyebrow: 'কর্মপরিবেশ ও গুণগত মান',
  sustainabilityTitle: 'টেকসই উৎপাদন ও নিরাপদ কর্মপরিবেশ',
  sustainabilitySubtitle:
    'আমরা শ্রমিকদের নিরাপত্তা, স্বাস্থ্যবিধি, সময়মতো বেতন ও নৈতিক উৎপাদন ব্যবস্থাকে সর্বোচ্চ অগ্রাধিকার দিই।',
  sustainabilityImageUrl: '/images/site/sustainability-floor.jpg',
  sustainabilityPoints: [
    {
      id: 's1',
      title: '০১. নিরাপদ ও স্বাস্থ্যসম্মত ফ্লোর',
      description:
        'পর্যাপ্ত আলো-বাতাস, অগ্নিনিরাপত্তা সরঞ্জাম, পরিচ্ছন্ন খাবার ঘর ও প্রাথমিক চিকিৎসার ব্যবস্থা।',
    },
    {
      id: 's2',
      title: '০২. ডিজিটাল হাজিরা ও স্বচ্ছ বেতন ব্যবস্থা',
      description:
        'প্রত্যেক শ্রমিকের দৈনিক ইন-আউট টাইম, ওভারটাইম ও মাসিক পে-স্লিপ ডিজিটালভাবে সংরক্ষিত ও স্বচ্ছ।',
    },
    {
      id: 's3',
      title: '০৩. মান নিয়ন্ত্রণ ও কোয়ালিটি ইন্সপেকশন',
      description:
        'কাটিং থেকে ফিনিশিং ও প্যাকিং পর্যন্ত প্রতিটি ধাপে নিখুঁত কোয়ালিটি চেকিং নিশ্চিত করা হয়।',
    },
    {
      id: 's4',
      title: '০৪. পরিবেশবান্ধব ও দায়িত্বশীল প্রক্রিয়া',
      description:
        'বর্জ্য ব্যবস্থাপনা, বিদ্যুৎ সাশ্রয়ী যন্ত্রপাতি ও পুনর্ব্যবহারযোগ্য প্যাকেজিং উপকরণে অগ্রাধিকার।',
    },
  ],

  // Certifications
  certificationsEyebrow: 'কমপ্লায়েন্স ও মানদণ্ড',
  certificationsSectionTitle: 'কমপ্লায়েন্স, সদস্যপদ ও সনদসমূহ',
  certifications: [
    {
      id: 'c1',
      title: 'ট্রেড লাইসেন্স ও নিবন্ধন',
      issuer: 'অ্যাডমিন থেকে প্রতিষ্ঠানের তথ্য যোগ করুন',
      code: '',
      description: 'বৈধ সরকারি ও বাণিজ্যিক নিবন্ধনের তথ্য এখানে প্রদর্শিত হবে।',
    },
    {
      id: 'c2',
      title: 'কোয়ালিটি ও কমপ্লায়েন্স মানদণ্ড',
      issuer: 'অ্যাডমিন থেকে সনদের নাম লিখুন',
      code: '',
      description: 'ISO, BSCI, SEDEX বা আপনার প্রতিষ্ঠানের প্রযোজ্য সনদ যুক্ত করুন।',
    },
    {
      id: 'c3',
      title: 'অ্যাসোসিয়েশন সদস্যপদ',
      issuer: 'অ্যাডমিন থেকে সদস্যপদ বিবরণ দিন',
      code: '',
      description: 'সংশ্লিষ্ট শিল্প সমিতি বা রপ্তানিকারক সংস্থার সদস্য নম্বর যুক্ত করুন।',
    },
  ],

  // Clients
  clientsEyebrow: 'বাণিজ্যিক অংশীদার',
  clientsSectionTitle: 'আমাদের ক্রেতা ও সহযোগী প্রতিষ্ঠানসমূহ',
  clientsSectionSubtitle:
    'দেশি ও আন্তর্জাতিক যেসকল বায়ার বা প্রতিষ্ঠানের সাথে আপনি কাজ করেন তাদের নাম অ্যাডমিন প্যানেল থেকে যুক্ত করুন।',
  clients: [],

  // Contact & Inquiry
  contactEyebrow: 'যোগাযোগ',
  contactSectionTitle: 'যোগাযোগ ও অর্ডার অনুসন্ধান',
  contactSectionSubtitle:
    'ব্যবসায়িক আলোচনা, পণ্যের কোটেশন, স্যাম্পল বা যেকোনো তথ্যের জন্য সরাসরি নিচের ফর্ম পূরণ করুন অথবা আমাদের ঠিকানায় যোগাযোগ করুন।',
  headOfficeTitle: 'প্রধান কার্যালয়',
  headOfficeAddress: 'অ্যাডমিন প্যানেল থেকে প্রধান কার্যালয়ের ঠিকানা যোগ করুন',
  factoryAddressTitle: 'কারখানা ও উৎপাদন ইউনিট',
  factoryAddress: 'অ্যাডমিন প্যানেল থেকে কারখানার পূর্ণাঙ্গ ঠিকানা যোগ করুন',
  contactPhoneLabel: 'ফোন নম্বর',
  contactPhone: 'অ্যাডমিন থেকে ফোন নম্বর যোগ করুন',
  contactEmailLabel: 'ইমেইল',
  contactEmail: 'অ্যাডমিন থেকে ইমেইল যোগ করুন',
  businessHoursLabel: 'অফিস ও কারখানার সময়সূচি',
  businessHours: 'শনিবার – বৃহস্পতিবার, সকাল ৮:০০ – বিকেল ৫:০০',
  websiteDomain: 'https://texwareofficial.store',
  whatsappNumber: '',
  whatsappButtonLabel: 'হোয়াটসঅ্যাপে যোগাযোগ',
  facebookUrl: '',
  facebookButtonLabel: 'ফেসবুক পেজ',
  googleMapUrl: '',
  googleMapButtonLabel: 'গুগল ম্যাপে দেখুন',
  inquiryFormTitle: 'সরাসরি বার্তা বা কোটেশন পাঠান',
  inquiryFormSubtitle: 'আপনার তথ্য ও প্রয়োজনীয়তা লিখে পাঠান—আমাদের প্রতিনিধি শীঘ্রই যোগাযোগ করবেন।',
  inquiryNameLabel: 'আপনার নাম *',
  inquiryCompanyLabel: 'প্রতিষ্ঠানের নাম',
  inquiryPhoneLabel: 'মোবাইল / ফোন নম্বর *',
  inquiryEmailLabel: 'ইমেইল ঠিকানা',
  inquirySubjectLabel: 'বিষয়',
  inquiryMessageLabel: 'বিস্তারিত বার্তা *',
  inquirySubmitLabel: 'বার্তা পাঠান',
  inquirySuccessTitle: 'ধন্যবাদ! আপনার বার্তা গ্রহণ করা হয়েছে',
  inquirySuccessMessage: 'আমাদের প্রতিনিধি শীঘ্রই আপনার প্রদত্ত মোবাইল নম্বর বা ইমেইলে যোগাযোগ করবেন।',

  // Footer
  footerQuickLinksTitle: 'দ্রুত লিংক',
  footerPortalTitle: 'পোর্টাল ও সেবা',
  footerAdminLoginLabel: '',
  footerWorkerLabel: 'শ্রমিক পোর্টাল লগইন',
  footerInvestorLabel: 'ইনভেস্টর পোর্টাল লগইন',
  footerApplyLabel: 'অনলাইন চাকরির আবেদন ফরম',
  footerUserAppLabel: 'বেতন ক্যালকুলেটর অ্যাপ',
  footerInstallLabel: 'ফোনে ওয়েব অ্যাপ ইনস্টল করুন',
  footerNote: '© টেক্স ওয়ার অ্যাপারেলস — সর্বস্বত্ব সংরক্ষিত।',
  footerRightNote: 'টেক্স ওয়ার অ্যাপারেলস · বাংলাদেশ',
  showWorkerLoginLink: true,
  showInvestorPortalLink: true,
  showApplyLink: true,
  showUserAppLink: true,
};
