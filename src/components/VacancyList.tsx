import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Character } from './characters/Character';
import {
  Search,
  MapPin,
  Clock,
  AlertCircle,
  Mic,
  MicOff,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  X,
  Check,
  Bookmark,
  GraduationCap,
  ArrowUpRight,
  Landmark,
  School,
  Banknote,
  Shield,
  HeartPulse,
  Map as MapIcon,
  Building2,
  Factory,
  Cpu,
  ShieldCheck,
  Briefcase,
  DoorOpen,
  Lock
} from 'lucide-react';
import {
  Vacancy,
  Language,
  UserProfile,
  Province,
  VacancyCategory,
  QualificationLevel,
  VacancySortOption,
  VacancyDeadlineFilter,
  VacancyStatus,
  PaginatedVacancyResponse
} from '../types';
import { t } from '../utils/translations';
import { num, L, matchScore, CARD, BTN_PRIMARY, H1, H2 } from '../utils/ui';
import { VacancyCardSkeleton } from './Skeletons';
import { VacancyCard } from './vacancy/VacancyCard';
import { countByStatus, getVacancyStatus } from './vacancy/status';
import { useCanSeeMatch } from './vacancy/useCanSeeMatch';
import { useSpeechToText } from '../hooks/useSpeechToText';
import { setPageSEO, setWebSiteSearchSchema } from '../utils/seo';

interface VacancyListProps {
  vacancies: Vacancy[];
  userProfile: UserProfile;
  lang: Language;
  onSelectVacancy: (vacancy: Vacancy) => void;
  onBookmark: (vacancy: Vacancy) => void;
  bookmarkedIds: string[];
}

const PROVINCES: (Province | 'All Nepal')[] = [
  'All Nepal',
  'Koshi',
  'Madhesh',
  'Bagmati',
  'Gandaki',
  'Lumbini',
  'Karnali',
  'Sudurpashchim'
];

const QUALIFICATIONS: (QualificationLevel | 'All')[] = [
  'All',
  'SEE/SLC',
  '+2 High School',
  'Bachelor Degree',
  'Master Degree',
  'MPhil/PhD'
];

const SUBJECT_OPTIONS = [
  { id: 'All', labelEn: 'All Subjects', labelNp: 'सबै विषय' },
  { id: 'Administration', labelEn: 'General Administration & Public Affairs', labelNp: 'प्रशासन तथा सार्वजनिक मामिला' },
  { id: 'Computer', labelEn: 'Computer Science & Information Tech (IT)', labelNp: 'कम्प्युटर तथा सूचना प्रविधि' },
  { id: 'Engineering', labelEn: 'Civil & Technical Engineering', labelNp: 'इन्जिनियरिङ तथा प्राविधिक' },
  { id: 'Statistics', labelEn: 'Statistics, Math & Economics', labelNp: 'तथ्याङ्क, गणित तथा अर्थशास्त्र' },
  { id: 'Health', labelEn: 'Health, Nursing & Medicine', labelNp: 'स्वास्थ्य, नर्सिङ तथा चिकित्सा' },
  { id: 'Agriculture', labelEn: 'Agriculture, Forestry & Environment', labelNp: 'कृषि, वन तथा वातावरण' },
  { id: 'Banking', labelEn: 'Banking, Commerce & Accountancy', labelNp: 'बैंकिङ, वाणिज्य तथा लेखा' },
  { id: 'Law', labelEn: 'Law, Justice & Constitutional Affairs', labelNp: 'कानुन, न्याय तथा संविधान' },
  { id: 'Education', labelEn: 'Education & Pedagogy', labelNp: 'शिक्षा तथा अध्यापन' }
];

const JOB_LEVEL_OPTIONS = [
  { id: 'All', labelEn: 'All Levels', labelNp: 'सबै तह/श्रेणी' },
  { id: 'Officer', labelEn: 'Officer Level (Gazetted Class III / Level 7-8)', labelNp: 'अधिकृत स्तर (रा.प. तृतीय / तह ७-८)' },
  { id: 'Non-Gazetted', labelEn: 'Assistant / NaSu Level (Level 4-5)', labelNp: 'सहायक / नासु स्तर (रा.प.अनं. प्रथम / तह ५)' },
  { id: 'Khari', labelEn: 'Kharidar / Assistant Level 4', labelNp: 'खरिदार / सहायक स्तर ४' },
  { id: 'Technical', labelEn: 'Technical & Engineering Cadre', labelNp: 'प्राविधिक तथा इन्जिनियरिङ' },
  { id: 'Uniformed', labelEn: 'Security & Uniformed Forces (ASI/Inspector)', labelNp: 'सुरक्षा तथा प्रहरी निरीक्षक/असई' }
];

// Vacancy types shown as "Browse by type" tiles on the home page.
const VACANCY_TYPES: { id: VacancyCategory; en: string; np: string; icon: React.ElementType }[] = [
  { id: 'Lok Sewa (PSC)', en: 'Lok Sewa', np: 'लोक सेवा', icon: Landmark },
  { id: 'Teacher Service (TSC)', en: 'Teaching', np: 'शिक्षक सेवा', icon: School },
  { id: 'Banking & Finance', en: 'Banking', np: 'बैंकिङ', icon: Banknote },
  { id: 'Security Forces', en: 'Security forces', np: 'सुरक्षा निकाय', icon: Shield },
  { id: 'Health Services', en: 'Health', np: 'स्वास्थ्य', icon: HeartPulse },
  { id: 'Provincial Lok Sewa', en: 'Provincial', np: 'प्रदेश लोक सेवा', icon: MapIcon },
  { id: 'Local Level (Nagarpalika)', en: 'Local level', np: 'स्थानीय तह', icon: Building2 },
  { id: 'Public Corporation', en: 'Corporations', np: 'संस्थान', icon: Factory },
  { id: 'IT & Engineering', en: 'IT & Engineering', np: 'आईटी तथा इन्जिनियरिङ', icon: Cpu }
];

const POPULAR_PRESETS: {
  label: string;
  search?: string;
  category?: string;
  deadline?: VacancyDeadlineFilter;
  province?: string;
  qualification?: string;
}[] = [
  { label: 'Statistical Assistant', search: 'Statistical Assistant' },
  { label: 'Computer / IT Officer', search: 'Computer' },
  { label: 'Closing This Week', deadline: 'week' as VacancyDeadlineFilter },
  { label: 'Bagmati Province', province: 'Bagmati' },
  { label: '+2 High School', qualification: '+2 High School' }
];

export const VacancyList: React.FC<VacancyListProps> = ({
  vacancies: initialVacancies,
  userProfile,
  lang,
  onSelectVacancy,
  onBookmark,
  bookmarkedIds
}) => {
  // Search & Filter State
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedProvince, setSelectedProvince] = useState<string>('All Nepal');
  const [selectedDistrict, setSelectedDistrict] = useState<string>('All');
  const [selectedOrg, setSelectedOrg] = useState<string>('All');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedQualification, setSelectedQualification] = useState<string>('All');
  const [selectedSubject, setSelectedSubject] = useState<string>('All');
  const [selectedJobLevel, setSelectedJobLevel] = useState<string>('All');
  const [selectedDeadline, setSelectedDeadline] = useState<VacancyDeadlineFilter>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  // Open notices are the default list; past-deadline ones live under "Closed vacancies".
  const [view, setView] = useState<'open' | 'closed'>('open');
  const [sortBy, setSortBy] = useState<VacancySortOption>('deadline_soonest');

  // Pagination State
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(12);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [totalCount, setTotalCount] = useState<number>(initialVacancies.length);

  // Data & Loading State
  const [items, setItems] = useState<Vacancy[]>(initialVacancies);
  const [loading, setLoading] = useState<boolean>(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [showMobileFilters, setShowMobileFilters] = useState<boolean>(false);
  const [isAdvancedFiltersOpen, setIsAdvancedFiltersOpen] = useState<boolean>(false);

  // Dynamic Facets from Server
  const [availableDistricts, setAvailableDistricts] = useState<string[]>([]);
  const [availableOrgs, setAvailableOrgs] = useState<string[]>([]);

  const searchInputRef = useRef<HTMLInputElement>(null);

  // Voice Search setup
  const { isListening, toggleListening, transcript } = useSpeechToText({
    lang: lang === 'np' ? 'ne-NP' : 'en-US',
    onTranscript: (t) => setSearchTerm(t)
  });

  useEffect(() => {
    if (transcript) {
      setSearchTerm(transcript);
    }
  }, [transcript]);

  // Keyboard shortcut "/" to focus search input
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement !== searchInputRef.current && !['input', 'textarea', 'select'].includes((document.activeElement?.tagName || '').toLowerCase())) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Debounce search input (300ms)
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setPage(1);
    }, 280);
    return () => clearTimeout(handler);
  }, [searchTerm]);

  // Set Search SEO schema on mount
  useEffect(() => {
    setWebSiteSearchSchema();
    setPageSEO({
      title: debouncedSearch
        ? `Search: "${debouncedSearch}" – Government Vacancies | SarkariSajha`
        : 'Nepal Government Jobs & Lok Sewa Vacancies – SarkariSajha',
      description: 'Search official Nepal Lok Sewa, TSC, banking, and public service vacancy notices. Filter by qualification, subject, province, and application deadline.'
    });
  }, [debouncedSearch]);

  // Fetch paginated & filtered data from API
  const fetchVacancies = async () => {
    setLoading(true);
    setFetchError(null);

    const queryParams = new URLSearchParams();
    if (debouncedSearch.trim()) queryParams.set('search', debouncedSearch.trim());
    if (selectedProvince !== 'All' && selectedProvince !== 'All Nepal') queryParams.set('province', selectedProvince);
    if (selectedDistrict !== 'All' && selectedDistrict.trim()) queryParams.set('district', selectedDistrict);
    if (selectedOrg !== 'All' && selectedOrg.trim()) queryParams.set('organization', selectedOrg);
    if (selectedCategory !== 'All') queryParams.set('category', selectedCategory);
    if (selectedQualification !== 'All') queryParams.set('qualification', selectedQualification);
    if (selectedSubject !== 'All') queryParams.set('subject', selectedSubject);
    if (selectedJobLevel !== 'All') queryParams.set('job_level', selectedJobLevel);
    queryParams.set(
      'deadline',
      view === 'closed' ? 'expired' : selectedDeadline === 'week' || selectedDeadline === 'month' ? selectedDeadline : 'active'
    );
    if (selectedStatus !== 'all' && selectedStatus !== 'All') queryParams.set('status', selectedStatus);
    queryParams.set('sortBy', sortBy);
    queryParams.set('page', page.toString());
    queryParams.set('limit', limit.toString());

    try {
      const res = await fetch(`/api/vacancies?${queryParams.toString()}`);
      if (!res.ok) {
        throw new Error(`Failed to fetch vacancies (Status ${res.status})`);
      }
      const data: PaginatedVacancyResponse | Vacancy[] = await res.json();

      if (Array.isArray(data)) {
        setItems(data);
        setTotalCount(data.length);
        setTotalPages(Math.ceil(data.length / limit) || 1);
      } else if (data && Array.isArray(data.data)) {
        setItems(data.data);
        setTotalCount(data.total);
        setTotalPages(data.totalPages || 1);
        if (data.facets?.districts) setAvailableDistricts(data.facets.districts);
        if (data.facets?.organizations) setAvailableOrgs(data.facets.organizations);
      }
    } catch (err: any) {
      console.warn('API fetch error, falling back to local dataset:', err);
      setFetchError(err?.message || 'Network error fetching live notices.');
      // Local fallback filter
      let local = initialVacancies.filter((v) => getVacancyStatus(v).isOpen === (view === 'open'));
      if (debouncedSearch) {
        const q = debouncedSearch.toLowerCase();
        local = local.filter(v =>
          v.title.toLowerCase().includes(q) ||
          (v.titleNp && v.titleNp.includes(q)) ||
          v.organization.toLowerCase().includes(q) ||
          v.position.toLowerCase().includes(q) ||
          (v.district && v.district.toLowerCase().includes(q))
        );
      }
      if (selectedProvince !== 'All Nepal' && selectedProvince !== 'All') {
        local = local.filter(v => v.province === selectedProvince || v.province === 'All Nepal');
      }
      setItems(local.slice((page - 1) * limit, page * limit));
      setTotalCount(local.length);
      setTotalPages(Math.ceil(local.length / limit) || 1);
    } finally {
      setLoading(false);
    }
  };

  // Trigger fetch when any search, filter, sort, or pagination param changes
  useEffect(() => {
    fetchVacancies();
  }, [
    debouncedSearch,
    selectedProvince,
    selectedDistrict,
    selectedOrg,
    selectedCategory,
    selectedQualification,
    selectedSubject,
    selectedJobLevel,
    selectedDeadline,
    selectedStatus,
    view,
    sortBy,
    page,
    limit
  ]);

  // Active filters count
  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (selectedProvince !== 'All Nepal' && selectedProvince !== 'All') count++;
    if (selectedDistrict !== 'All') count++;
    if (selectedOrg !== 'All') count++;
    if (selectedCategory !== 'All') count++;
    if (selectedQualification !== 'All') count++;
    if (selectedSubject !== 'All') count++;
    if (selectedJobLevel !== 'All') count++;
    if (selectedDeadline !== 'all') count++;
    if (selectedStatus !== 'all' && selectedStatus !== 'All') count++;
    return count;
  }, [
    selectedProvince,
    selectedDistrict,
    selectedOrg,
    selectedCategory,
    selectedQualification,
    selectedSubject,
    selectedJobLevel,
    selectedDeadline,
    selectedStatus
  ]);

  const handleResetFilters = () => {
    setSearchTerm('');
    setDebouncedSearch('');
    setSelectedProvince('All Nepal');
    setSelectedDistrict('All');
    setSelectedOrg('All');
    setSelectedCategory('All');
    setSelectedQualification('All');
    setSelectedSubject('All');
    setSelectedJobLevel('All');
    setSelectedDeadline('all');
    setSelectedStatus('all');
    setSortBy('deadline_soonest');
    setPage(1);
  };

  // Calculate quick candidate eligibility
  const checkQuickEligibility = (v: Vacancy) => {
    const isQualMet =
      v.qualifications.minLevel === userProfile.qualificationLevel ||
      userProfile.qualificationLevel === 'Master Degree' ||
      userProfile.qualificationLevel === 'MPhil/PhD' ||
      (userProfile.qualificationLevel === 'Bachelor Degree' && v.qualifications.minLevel !== 'Master Degree' && v.qualifications.minLevel !== 'MPhil/PhD');
    const isProvMet = v.province === 'All Nepal' || v.province === userProfile.province;
    const isAgeMet = userProfile.age >= v.qualifications.minAge && userProfile.age <= v.qualifications.maxAge;

    return isQualMet && isProvMet && isAgeMet;
  };

  const np = lang === 'np';

  // Open vs closed totals, and per-type counts for the list being shown.
  const viewCounts = useMemo(() => {
    let open = 0;
    let closed = 0;
    initialVacancies.forEach((v) => (getVacancyStatus(v).isOpen ? open++ : closed++));
    return { open, closed };
  }, [initialVacancies]);

  const typeCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    initialVacancies.forEach((v) => {
      if (getVacancyStatus(v).isOpen !== (view === 'open')) return;
      counts[v.category] = (counts[v.category] || 0) + 1;
    });
    return counts;
  }, [initialVacancies, view]);

  const switchView = (next: 'open' | 'closed') => {
    if (next === view) return;
    setView(next);
    setSelectedCategory('All');
    if (next === 'closed') setSelectedDeadline('all');
    setPage(1);
  };

  const listTopRef = useRef<HTMLDivElement>(null);
  const pickType = (id: string) => {
    setSelectedCategory((cur) => (cur === id ? 'All' : id));
    setPage(1);
    requestAnimationFrame(() => listTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  const selectClass =
    'w-full h-12 px-4 rounded-2xl bg-white border-2 border-slate-200 text-[14.5px] text-ink focus:outline-none focus:border-ink dark:bg-slate-900 dark:border-slate-700 dark:text-white';
  const labelClass = 'block text-[13px] font-semibold text-slate-600 dark:text-slate-300 mb-1.5 pl-1';

  const SORTS = [
    { id: 'newest', labelEn: 'Newest', labelNp: 'नयाँ' },
    { id: 'deadline_soonest', labelEn: 'Closing soon', labelNp: 'छिटो म्याद' },
    { id: 'most_viewed', labelEn: 'Popular', labelNp: 'लोकप्रिय' },
    { id: 'most_saved', labelEn: 'Most saved', labelNp: 'धेरै सुरक्षित' }
  ];

  const tr = L(lang);
  const canSeeMatch = useCanSeeMatch(userProfile);

  // Open / closing / closed all come from one helper (real deadline vs today).
  const hasQuery = activeFiltersCount > 0 || debouncedSearch.trim() !== '';
  const statusCounts = useMemo(
    () => countByStatus(!hasQuery && initialVacancies.length > 0 ? initialVacancies : items),
    [hasQuery, initialVacancies, items]
  );

  // When sorting by closing date, keep still-open notices first (soonest deadline),
  // then closed ones (most recently closed first).
  const orderedItems = useMemo(() => {
    if (sortBy !== 'deadline_soonest') return items;
    return [...items].sort((a, b) => {
      const sa = getVacancyStatus(a);
      const sb = getVacancyStatus(b);
      if (sa.isOpen !== sb.isOpen) return sa.isOpen ? -1 : 1;
      return sa.isOpen ? sa.days - sb.days : sb.days - sa.days;
    });
  }, [items, sortBy]);

  const chipCats = ['All', ...VACANCY_TYPES.map((t) => t.id).filter((id) => (typeCounts[id] || 0) > 0)];

  const bubble =
    view === 'closed'
      ? tr('These jobs are closed. Look at them to get ready for the next round.', 'यी विज्ञापन बन्द भए। अर्को पटकको तयारीका लागि हेर्नुहोस्।')
      : viewCounts.open === 0
        ? tr('No job is open today. I check every day — come back soon!', 'आज कुनै जागिर खुला छैन। म हरेक दिन हेर्छु — छिट्टै फेरि आउनुहोस्!')
        : statusCounts.closing > 0
          ? tr(`${viewCounts.open} jobs are open. ${statusCounts.closing} close this week — hurry!`, `${num(viewCounts.open, lang)} जागिर खुला छन्। ${num(statusCounts.closing, lang)} यो हप्ता बन्द हुँदैछन् — छिटो गर्नुहोस्!`)
          : tr(`${viewCounts.open} jobs are open for you right now.`, `अहिले ${num(viewCounts.open, lang)} जागिर खुला छन्।`);

  const heroPose = view === 'closed' ? 'read' : viewCounts.open === 0 ? 'sleep' : 'search';

  return (
    <div className="flex flex-col gap-5 pt-6 pb-6">
      {/* HERO: paper card with tape, a friendly helper and the search box */}
      <section className="rc-paper p-5 sm:p-7 mt-2 flex flex-col gap-5">
        <span className="rc-tape" style={{ ['--tape' as string]: '#bfe0f7' } as React.CSSProperties} />
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,340px)] md:items-end">
          <div className="min-w-0">
            <p className="rc-hand text-[17px] sm:text-[19px] text-[#c2410c] dark:text-[#fdba74]">
              {tr('Namaste! Find your sarkari job here', 'नमस्ते! आफ्नो सरकारी जागिर यहाँ खोज्नुहोस्')}
            </p>
            <h1 className="mt-1 font-display font-bold tracking-[-0.03em] leading-[1.05] text-ink dark:text-white text-[32px] sm:text-[46px] [text-wrap:balance]">
              {tr('Government jobs', 'सरकारी जागिर')} <span className="vc-hl">{tr('open now', 'अहिले खुला')}</span>
            </h1>
            <p className="mt-2 max-w-[36rem] text-[14.5px] leading-relaxed text-slate-600 dark:text-slate-300 hidden sm:flex gap-1.5">
              <ShieldCheck className="w-[18px] h-[18px] shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
              <span>
                {tr(
                  'Lok Sewa, teachers, provinces, banks, police and army — every notice checked against the official one.',
                  'लोक सेवा, शिक्षक, प्रदेश, बैंक, प्रहरी र सेना — हरेक सूचना आधिकारिक सूचनासँग भिडाएर।'
                )}
              </span>
            </p>
          </div>
          <div className="flex items-end gap-2 min-w-0 rc-pop">
            <span className="shrink-0 -mb-2 sm:hidden"><Character pose={heroPose} size={84} /></span>
            <span className="shrink-0 -mb-3 hidden sm:block"><Character pose={heroPose} size={120} /></span>
            <div className="rc-say min-w-0 flex-1 !py-3 !px-4">
              <p className="rc-hand text-[16.5px] sm:text-[18px] leading-snug">{bubble}</p>
            </div>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setDebouncedSearch(searchTerm);
            setPage(1);
          }}
          className="flex items-center gap-2 w-full h-14 pl-4 pr-1.5 rounded-full bg-white border-2 border-ink shadow-[3px_3px_0_#0b1220] focus-within:ring-4 focus-within:ring-sky-200 dark:bg-slate-900 dark:border-slate-200 dark:shadow-[3px_3px_0_#e2e8f0]"
        >
          <Search className="w-5 h-5 text-slate-500 shrink-0" strokeWidth={2.2} />
          <input
            ref={searchInputRef}
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            aria-label={tr('Search vacancies', 'विज्ञापन खोज्नुहोस्')}
            placeholder={tr('Type a job, office or notice no.', 'पद, कार्यालय वा विज्ञापन नम्बर लेख्नुहोस्')}
            className="flex-1 min-w-0 bg-transparent text-[15.5px] text-ink dark:text-white placeholder:text-slate-400 focus:outline-none"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                searchInputRef.current?.focus();
              }}
              className="w-10 h-10 shrink-0 inline-flex items-center justify-center rounded-full text-slate-400 hover:text-ink hover:bg-slate-100 transition dark:hover:bg-slate-800 dark:hover:text-white"
              aria-label={tr('Clear search', 'खोज हटाउनुहोस्')}
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={toggleListening}
            aria-label={tr('Voice search', 'बोलेर खोज्नुहोस्')}
            title={tr('Speak to search', 'बोलेर खोज्नुहोस्')}
            className={`w-11 h-11 shrink-0 inline-flex items-center justify-center rounded-full transition ${
              isListening ? 'bg-rose-500 text-white' : 'bg-sky-50 text-ink hover:bg-sky-100 dark:bg-slate-800 dark:text-white'
            }`}
          >
            {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>
          <button type="submit" className="h-11 px-4 sm:px-6 shrink-0 rounded-full bg-ink text-white text-[15px] font-semibold hover:bg-black transition dark:bg-white dark:text-ink">
            <span className="hidden sm:inline">{tr('Search', 'खोज्नुहोस्')}</span>
            <Search className="w-5 h-5 sm:hidden" aria-label={tr('Search', 'खोज्नुहोस्')} />
          </button>
        </form>
        {isListening && <p className="-mt-2 text-sm text-rose-600 rc-hand">{tr('Listening… say a job or office name', 'सुन्दैछ… पद वा कार्यालयको नाम भन्नुहोस्')}</p>}

        {/* Job type chips with pictures */}
        <div className="flex gap-2 overflow-x-auto py-1 no-scrollbar -mx-5 px-5 sm:mx-0 sm:px-0 sm:flex-wrap" role="tablist" aria-label={tr('Vacancy type', 'विज्ञापनको प्रकार')}>
          {chipCats.map((c) => {
            const active = selectedCategory === c;
            const type = VACANCY_TYPES.find((t) => t.id === c);
            const Icon = type?.icon || Briefcase;
            const label = c === 'All' ? tr('All jobs', 'सबै') : np ? type?.np : type?.en || c;
            const count = c === 'All' ? (view === 'open' ? viewCounts.open : viewCounts.closed) : typeCounts[c] || 0;
            return (
              <button
                key={c}
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setSelectedCategory(c);
                  setPage(1);
                }}
                className={`flex-none inline-flex items-center gap-1.5 h-11 pl-2 pr-3.5 rounded-full text-[14px] font-medium whitespace-nowrap border-2 transition ${
                  active
                    ? 'bg-ink text-white border-ink dark:bg-white dark:text-ink dark:border-white'
                    : 'bg-white text-ink border-slate-200 hover:border-slate-400 dark:bg-slate-900 dark:text-slate-100 dark:border-slate-700'
                }`}
              >
                <span className={`w-7 h-7 rounded-full grid place-items-center ${active ? 'bg-white/15 dark:bg-ink/10' : 'bg-sky-50 dark:bg-slate-800'}`}>
                  <Icon className="w-4 h-4" strokeWidth={2.2} />
                </span>
                {label}
                <span className={`text-[12.5px] font-semibold ${active ? 'opacity-80' : 'text-slate-400'}`}>{num(count, lang)}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* OPEN / CLOSED + FILTERS */}
      <div ref={listTopRef} className="scroll-mt-28 flex items-center justify-between gap-2 sm:gap-3">
        <div className="flex gap-2 sm:gap-2.5" role="tablist" aria-label={tr('Vacancy status', 'विज्ञापनको अवस्था')}>
          {([
            ['open', tr('Open', 'खुला'), viewCounts.open, DoorOpen, '#dff1e1', '#12803f'],
            ['closed', tr('Closed', 'बन्द भएका'), viewCounts.closed, Lock, '#eef2f6', '#667085']
          ] as const).map(([id, label, count, Icon, bg, fg]) => (
            <button key={id} role="tab" aria-selected={view === id} onClick={() => switchView(id)} className="vc-tab">
              <span className="vc-tab-ico" style={{ background: bg }}>
                <Icon className="w-5 h-5" style={{ color: fg }} strokeWidth={2.2} />
              </span>
              <span className="flex flex-col items-start leading-tight">
                <span className="font-display text-[20px] font-bold">{num(count, lang)}</span>
                <span className="text-[12.5px] font-medium text-slate-500 dark:text-slate-400">{label}</span>
              </span>
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden md:inline text-[13px] text-slate-500 dark:text-slate-400">
            {view === 'closed' && sortBy === 'deadline_soonest'
              ? tr('Recently closed first', 'हालै बन्द भएका पहिले')
              : sortBy === 'deadline_soonest' ? tr('Closing soonest first', 'छिटो बन्द हुने पहिले') : SORTS.find((s) => s.id === sortBy)?.[np ? 'labelNp' : 'labelEn']}
          </span>
          <button
            onClick={() => setIsAdvancedFiltersOpen(!isAdvancedFiltersOpen)}
            aria-expanded={isAdvancedFiltersOpen}
            aria-label={tr('Filters', 'फिल्टर')}
            className={`relative h-11 min-w-11 px-3 sm:px-4 inline-flex items-center justify-center gap-2 rounded-full border-2 text-[14px] font-semibold transition ${
              isAdvancedFiltersOpen
                ? 'bg-ink text-white border-ink dark:bg-white dark:text-ink dark:border-white'
                : 'bg-white text-ink border-slate-200 hover:border-slate-400 dark:bg-slate-900 dark:text-white dark:border-slate-700'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span className="hidden sm:inline">{tr('Filters', 'फिल्टर')}</span>
            {activeFiltersCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 sm:static min-w-5 h-5 px-1 rounded-full bg-[#f97316] text-white text-[11px] inline-flex items-center justify-center">{num(activeFiltersCount, lang)}</span>
            )}
          </button>
        </div>
      </div>

      <h2 className="sr-only">
        {view === 'open' ? tr('Open notices', 'खुला विज्ञापनहरू') : tr('Closed vacancies', 'बन्द भएका विज्ञापन')} {num(totalCount, lang)}
      </h2>
      {view === 'open' && statusCounts.closing > 0 && (
        <p className="-mt-2 inline-flex self-start items-center gap-2 rounded-full bg-amber-50 text-amber-800 px-3 py-1.5 text-[13.5px] font-medium dark:bg-amber-500/10 dark:text-amber-300">
          <Clock className="w-4 h-4" />
          {tr(`${statusCounts.closing} close this week`, `${num(statusCounts.closing, lang)} यो हप्ता बन्द हुँदैछन्`)}
        </p>
      )}

      {/* FILTER PANEL */}
      {isAdvancedFiltersOpen && (
        <section className="rc-paper rc-pop p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-lg font-semibold text-ink dark:text-white flex items-center gap-2">
              <SlidersHorizontal className="w-5 h-5" /> {tr('Choose what you want', 'आफूलाई चाहिने छान्नुहोस्')}
            </h3>
            <div className="flex items-center gap-2">
              {activeFiltersCount > 0 && (
                <button onClick={handleResetFilters} className="px-3 h-10 rounded-full text-[13.5px] font-medium text-rose-700 hover:bg-rose-50 transition dark:text-rose-300 dark:hover:bg-rose-500/10">
                  {tr('Clear all', 'सबै हटाउनुहोस्')}
                </button>
              )}
              <button onClick={() => setIsAdvancedFiltersOpen(false)} className="w-11 h-11 inline-flex items-center justify-center rounded-full bg-sky-50 text-ink dark:bg-slate-800 dark:text-white" aria-label={tr('Close filters', 'फिल्टर बन्द')}>
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className={labelClass}>{tr('Sort by', 'क्रम')}</label>
              <select value={sortBy} onChange={(e) => { setSortBy(e.target.value as VacancySortOption); setPage(1); }} className={selectClass}>
                {SORTS.map((o) => (
                  <option key={o.id} value={o.id}>{np ? o.labelNp : o.labelEn}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>{tr('Province', 'प्रदेश')}</label>
              <select value={selectedProvince} onChange={(e) => { setSelectedProvince(e.target.value); setPage(1); }} className={selectClass}>
                {PROVINCES.map((prov) => (
                  <option key={prov} value={prov}>{prov}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>{tr('District', 'जिल्ला')}</label>
              <select value={selectedDistrict} onChange={(e) => { setSelectedDistrict(e.target.value); setPage(1); }} className={selectClass}>
                <option value="All">{tr('All districts', 'सबै जिल्ला')}</option>
                {['Kathmandu', 'Pokhara', 'Biratnagar', 'Lalitpur', 'Chitwan', 'Butwal', 'Janakpur', ...availableDistricts]
                  .filter((d, i, a) => a.indexOf(d) === i)
                  .map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>{tr('Qualification', 'न्यूनतम योग्यता')}</label>
              <select value={selectedQualification} onChange={(e) => { setSelectedQualification(e.target.value); setPage(1); }} className={selectClass}>
                {QUALIFICATIONS.map((q) => (
                  <option key={q} value={q}>{q}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>{tr('Subject', 'विषय')}</label>
              <select value={selectedSubject} onChange={(e) => { setSelectedSubject(e.target.value); setPage(1); }} className={selectClass}>
                {SUBJECT_OPTIONS.map((sub) => (
                  <option key={sub.id} value={sub.id}>{np ? sub.labelNp : sub.labelEn}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>{tr('Job level', 'तह / श्रेणी')}</label>
              <select value={selectedJobLevel} onChange={(e) => { setSelectedJobLevel(e.target.value); setPage(1); }} className={selectClass}>
                {JOB_LEVEL_OPTIONS.map((lvl) => (
                  <option key={lvl.id} value={lvl.id}>{np ? lvl.labelNp : lvl.labelEn}</option>
                ))}
              </select>
            </div>
            {view === 'open' && (
            <div>
              <label className={labelClass}>{tr('Deadline', 'म्याद')}</label>
              <select value={selectedDeadline} onChange={(e) => { setSelectedDeadline(e.target.value as VacancyDeadlineFilter); setPage(1); }} className={selectClass}>
                <option value="all">{tr('Any deadline', 'सबै म्याद')}</option>
                <option value="week">{tr('Closing in 7 days', '७ दिनभित्र')}</option>
                <option value="month">{tr('Closing in 30 days', '३० दिनभित्र')}</option>
              </select>
            </div>
            )}
            <div>
              <label className={labelClass}>{tr('Organization', 'निकाय')}</label>
              <select value={selectedOrg} onChange={(e) => { setSelectedOrg(e.target.value); setPage(1); }} className={selectClass}>
                <option value="All">{tr('All organizations', 'सबै निकाय')}</option>
                {['PSC', 'TSC', 'NRB', 'Nepal Bank', 'Nepal Police', 'Statistics', 'MoALD', 'Koshi', 'Madhesh', ...availableOrgs]
                  .filter((d, i, a) => a.indexOf(d) === i)
                  .map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
              </select>
            </div>
          </div>
        </section>
      )}

      {/* ERROR */}
      {fetchError && (
        <div className={`${CARD} px-5 py-4 flex items-center justify-between gap-3 text-sm`}>
          <span className="flex items-center gap-2 text-ink-soft">
            <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
            {tr('Couldn’t load live notices. Showing saved data.', 'प्रत्यक्ष सूचना लोड हुन सकेन।')}
          </span>
          <button onClick={fetchVacancies} className="px-4 h-9 rounded-full bg-ink text-white text-sm shrink-0">
            {tr('Retry', 'पुनः प्रयास')}
          </button>
        </div>
      )}

      {/* GRID */}
      {loading ? (
        <VacancyCardSkeleton count={Math.min(limit, 6)} />
      ) : items.length === 0 ? (
        <div className="rc-paper py-10 px-6 flex flex-col items-center text-center">
          <Character pose={hasQuery ? 'search' : view === 'open' ? 'sleep' : 'think'} size={136} className="ss-ch-pop" />
          <div className="rc-say mt-2 max-w-md">
            <p className="rc-hand text-[19px] leading-snug">
              {view === 'open' && !hasQuery
                ? tr('No job is open right now. I will show new ones here!', 'अहिले कुनै जागिर खुला छैन। नयाँ आए यहीँ देखाउँछु!')
                : tr('I could not find a job for that.', 'त्यसका लागि कुनै जागिर भेटिनँ।')}
            </p>
            <p className="mt-1 text-[13.5px] text-slate-600 dark:text-slate-300">{tr('Try other words or clear your filters.', 'फरक शब्द प्रयोग गर्नुहोस् वा फिल्टर हटाउनुहोस्।')}</p>
          </div>
          {hasQuery ? (
            <button onClick={handleResetFilters} className={`mt-6 ${BTN_PRIMARY}`}>
              {tr('Clear filters', 'फिल्टर हटाउनुहोस्')}
            </button>
          ) : view === 'open' && viewCounts.closed > 0 ? (
            <button onClick={() => switchView('closed')} className={`mt-6 ${BTN_PRIMARY}`}>
              {tr('See closed vacancies', 'बन्द भएका विज्ञापन हेर्नुहोस्')}
            </button>
          ) : null}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {orderedItems.map((vacancy) => {
              const type = VACANCY_TYPES.find((t) => t.id === vacancy.category);
              return (
                <VacancyCard
                  key={vacancy.id}
                  vacancy={vacancy}
                  lang={lang}
                  isBookmarked={bookmarkedIds.includes(vacancy.id)}
                  onSelect={onSelectVacancy}
                  onBookmark={onBookmark}
                  categoryLabel={np ? type?.np || vacancy.category : type?.en || vacancy.category}
                  match={canSeeMatch ? matchScore(vacancy, userProfile).score : null}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* PAGINATION */}
      {totalPages > 1 && (
        <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-sm text-ink-soft">
            {num((page - 1) * limit + 1, lang)}–{num(Math.min(page * limit, totalCount), lang)} {tr('of', 'मध्ये')} {num(totalCount, lang)}
          </p>
          <div className="flex items-center gap-1 p-1 rounded-full bg-white shadow-soft">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="w-10 h-10 inline-flex items-center justify-center rounded-full text-ink hover:bg-sky-50 disabled:opacity-30 disabled:pointer-events-none"
              aria-label={tr('Previous page', 'अघिल्लो पृष्ठ')}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            {Array.from({ length: totalPages }, (_, idx) => idx + 1)
              .filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
              .map((p, idx, arr) => {
                const prevP = arr[idx - 1];
                return (
                  <React.Fragment key={p}>
                    {prevP && p - prevP > 1 && <span className="px-1 text-[#98a2b3] text-sm">…</span>}
                    <button
                      onClick={() => setPage(p)}
                      aria-current={page === p ? 'page' : undefined}
                      className={`w-10 h-10 rounded-full text-sm transition ${page === p ? 'bg-ink text-white' : 'text-ink hover:bg-sky-50'}`}
                    >
                      {num(p, lang)}
                    </button>
                  </React.Fragment>
                );
              })}
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="w-10 h-10 inline-flex items-center justify-center rounded-full text-ink hover:bg-sky-50 disabled:opacity-30 disabled:pointer-events-none"
              aria-label={tr('Next page', 'अर्को पृष्ठ')}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <select
            value={limit}
            onChange={(e) => {
              setLimit(Number(e.target.value));
              setPage(1);
            }}
            aria-label={tr('Results per page', 'प्रति पृष्ठ')}
            className="h-9 px-3 rounded-full bg-white border border-[#e4e7ec] text-sm text-ink-soft focus:outline-none"
          >
            {[6, 12, 24].map((size) => (
              <option key={size} value={size}>
                {num(size, lang)} {tr('per page', 'प्रति पृष्ठ')}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
};
