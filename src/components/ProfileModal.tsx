import React, { useState, useMemo } from 'react';
import {
  X, Check, Camera, User, Mail, Phone, Cake, MapPin, Map as MapIcon, Home, GraduationCap, BookOpen, Calendar,
  School, Target, Building2, Briefcase, PenLine, Crown, Plus,
} from 'lucide-react';
import { UserProfile, QualificationLevel, Province, VacancyCategory, Language, QuizAttempt } from '../types';
import { NEPAL_DISTRICTS, NEPAL_PROVINCES } from '../data/nepalLocations';
import { compressAvatar } from '../lib/compressAvatar';
import { num } from '../utils/ui';
import { SketchRing, Coach } from './dashboard/ReportCard';
import { EXAM_CHOICES, examChoice, guessExamArt, ExamArt, PictureCard, FieldRow, ProgressStrip } from './profile/ProfileParts';
import '../styles/profile.css';

interface ProfileModalProps {
  userProfile: UserProfile;
  lang: Language;
  onClose: () => void;
  onSave: (updated: UserProfile) => void;
  /** Optional: attempts the app already loaded. When given, a small "My progress" strip is shown. */
  quizAttempts?: QuizAttempt[];
  /** Optional: opens Dashboard → Preparation. */
  onOpenProgress?: () => void;
}

const AVAILABLE_CATEGORIES: VacancyCategory[] = [
  'Lok Sewa (PSC)',
  'Banking & Finance',
  'Teacher Service (TSC)',
  'Security Forces',
  'Health Services',
  'Public Corporation',
  'IT & Engineering'
];

const CATEGORY_NP: Record<string, string> = {
  'Lok Sewa (PSC)': 'लोक सेवा',
  'Banking & Finance': 'बैंक तथा वित्त',
  'Teacher Service (TSC)': 'शिक्षक सेवा',
  'Security Forces': 'सुरक्षा निकाय',
  'Health Services': 'स्वास्थ्य सेवा',
  'Public Corporation': 'सार्वजनिक संस्थान',
  'IT & Engineering': 'आईटी तथा इन्जिनियरिङ'
};

const EXAM_PREFERENCE_OPTIONS = EXAM_CHOICES.map((e) => e.value);

const QUAL_CHOICES: { value: QualificationLevel; en: string; np: string; sub: string; subNp: string }[] = [
  { value: 'SEE/SLC', en: 'SEE / SLC', np: 'एसईई / एसएलसी', sub: 'Class 10', subNp: 'कक्षा १०' },
  { value: '+2 High School', en: '+2', np: '+२', sub: 'Class 12', subNp: 'कक्षा १२' },
  { value: 'Bachelor Degree', en: "Bachelor's", np: 'स्नातक', sub: 'BA, BBS, BSc…', subNp: 'बीए, बीबीएस…' },
  { value: 'Master Degree', en: "Master's", np: 'स्नातकोत्तर', sub: 'MA, MBS, MSc…', subNp: 'एमए, एमबीएस…' },
  { value: 'MPhil/PhD', en: 'MPhil / PhD', np: 'एमफिल / पीएचडी', sub: 'Research', subNp: 'अनुसन्धान' }
];

const FIELD_SUGGESTIONS: [string, string][] = [
  ['Management', 'व्यवस्थापन'], ['Education', 'शिक्षा'], ['Humanities', 'मानविकी'], ['Law', 'कानून'],
  ['Statistics', 'तथ्याङ्क'], ['Civil Engineering', 'सिभिल इन्जिनियरिङ'], ['Computer Science', 'कम्प्युटर'],
  ['Nursing', 'नर्सिङ'], ['Agriculture', 'कृषि'], ['Science', 'विज्ञान']
];

export const ProfileModal: React.FC<ProfileModalProps> = ({
  userProfile,
  lang,
  onClose,
  onSave,
  quizAttempts,
  onOpenProgress
}) => {
  // Personal
  const [name, setName] = useState(userProfile.name || '');
  const [email, setEmail] = useState(userProfile.email || '');
  const [phone, setPhone] = useState(userProfile.phone || '');
  const [dateOfBirth, setDateOfBirth] = useState(userProfile.dateOfBirth || '');
  const [photoUrl, setPhotoUrl] = useState(userProfile.photoUrl || '');
  const [age, setAge] = useState<number>(userProfile.age || 25);

  // Location
  const [province, setProvince] = useState<Province>(userProfile.province || 'Bagmati');
  const [district, setDistrict] = useState(userProfile.district || '');
  const [municipality, setMunicipality] = useState(userProfile.municipality || '');
  const [ward, setWard] = useState<string | number>(userProfile.ward || '');

  // Education
  const [qualificationLevel, setQualificationLevel] = useState<QualificationLevel>(
    userProfile.qualificationLevel || 'Bachelor Degree'
  );
  const [fieldOfStudy, setFieldOfStudy] = useState(userProfile.fieldOfStudy || '');
  const [institution, setInstitution] = useState(userProfile.institution || '');
  const [graduationYear, setGraduationYear] = useState<string | number>(userProfile.graduationYear || '');

  // Career & Exam Preferences
  const [preferredExam, setPreferredExam] = useState(userProfile.preferredExam || 'Lok Sewa (PSC) - Gazetted Section Officer (Adhikrit)');
  const [preferredCategories, setPreferredCategories] = useState<VacancyCategory[]>(
    userProfile.preferredCategories || ['Lok Sewa (PSC)', 'Banking & Finance']
  );
  const [preferredOrganization, setPreferredOrganization] = useState(userProfile.preferredOrganization || '');
  const [preferredProvince, setPreferredProvince] = useState<Province>(
    userProfile.preferredProvince || userProfile.province || 'Bagmati'
  );
  const [preferredDistrict, setPreferredDistrict] = useState(userProfile.preferredDistrict || '');
  const [resumeText, setResumeText] = useState(userProfile.resumeText || '');

  // Dynamic Nepal Districts for selected province
  const availableDistricts = useMemo(() => {
    return NEPAL_DISTRICTS.filter((d) => d.province === province);
  }, [province]);

  const preferredAvailableDistricts = useMemo(() => {
    return NEPAL_DISTRICTS.filter((d) => d.province === preferredProvince);
  }, [preferredProvince]);

  const np = lang === 'np';
  const [saved, setSaved] = useState<UserProfile>(userProfile);
  const [editing, setEditing] = useState<FieldKey | null>(null);
  const [sheetError, setSheetError] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState<null | 'compressing' | 'uploading' | 'removing'>(null);
  const [photoNote, setPhotoNote] = useState<string | null>(null);

  const buildUpdated = (overrides: Partial<UserProfile> = {}): UserProfile => ({
    ...saved,
    name: name.trim(),
    email: email.trim(),
    phone: phone.trim(),
    dateOfBirth: dateOfBirth || undefined,
    photoUrl: photoUrl.trim() || undefined,
    age: Number(age) || 25,
    province,
    district: district || undefined,
    municipality: municipality.trim() || undefined,
    ward: ward ? String(ward).trim() : undefined,
    qualificationLevel,
    fieldOfStudy: fieldOfStudy.trim(),
    institution: institution.trim() || undefined,
    graduationYear: graduationYear ? String(graduationYear).trim() : undefined,
    preferredExam: preferredExam || undefined,
    preferredCategories,
    preferredOrganization: preferredOrganization.trim() || undefined,
    preferredProvince,
    preferredDistrict: preferredDistrict || undefined,
    resumeText: resumeText.trim() || undefined,
    updatedAt: new Date().toISOString(),
    ...overrides
  });

  const commit = (overrides: Partial<UserProfile> = {}) => {
    const updated = buildUpdated(overrides);
    setSaved(updated);
    onSave(updated);
  };

  /** Puts every field back to the last saved profile (used by Cancel). */
  const resetFields = () => {
    const p = saved;
    setName(p.name || '');
    setEmail(p.email || '');
    setPhone(p.phone || '');
    setDateOfBirth(p.dateOfBirth || '');
    setPhotoUrl(p.photoUrl || '');
    setAge(p.age || 25);
    setProvince(p.province || 'Bagmati');
    setDistrict(p.district || '');
    setMunicipality(p.municipality || '');
    setWard(p.ward || '');
    setQualificationLevel(p.qualificationLevel || 'Bachelor Degree');
    setFieldOfStudy(p.fieldOfStudy || '');
    setInstitution(p.institution || '');
    setGraduationYear(p.graduationYear || '');
    setPreferredExam(p.preferredExam || EXAM_PREFERENCE_OPTIONS[0]);
    setPreferredOrganization(p.preferredOrganization || '');
    setPreferredProvince(p.preferredProvince || p.province || 'Bagmati');
    setPreferredDistrict(p.preferredDistrict || '');
    setResumeText(p.resumeText || '');
  };

  const openSheet = (k: FieldKey) => {
    setSheetError(null);
    setEditing(k);
  };
  const closeSheet = () => {
    resetFields();
    setSheetError(null);
    setEditing(null);
  };
  const saveSheet = (e: React.FormEvent) => {
    e.preventDefault();
    const required: Partial<Record<FieldKey, [string, string, string]>> = {
      name: [name, 'Enter your full name.', 'पूरा नाम लेख्नुहोस्।'],
      email: [email, 'Enter your email address.', 'इमेल ठेगाना लेख्नुहोस्।'],
      phone: [phone, 'Enter your phone number.', 'फोन नम्बर लेख्नुहोस्।'],
      field: [fieldOfStudy, 'Enter your field of study.', 'अध्ययनको विषय लेख्नुहोस्।']
    };
    const req = editing ? required[editing] : undefined;
    if (req && !String(req[0]).trim()) {
      setSheetError(np ? req[2] : req[1]);
      return;
    }
    commit();
    setEditing(null);
  };

  /** Compresses the picked photo to a small WebP in the browser, then uploads it. */
  const handlePhotoPick = async (file: File | undefined) => {
    if (!file) return;
    setSheetError(null);
    setPhotoNote(null);
    try {
      setPhotoBusy('compressing');
      const webp = await compressAvatar(file);
      setPhotoBusy('uploading');
      const res = await fetch('/api/profile/photo', { method: 'POST', headers: { 'Content-Type': 'image/webp' }, body: webp });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.photoUrl) {
        const msg =
          res.status === 401
            ? np ? 'फोटो राख्न पहिले साइन इन गर्नुहोस्।' : 'Sign in to add a photo.'
            : data.error || (np ? 'फोटो अपलोड भएन। फेरि प्रयास गर्नुहोस्।' : 'Could not upload the photo. Please try again.');
        throw new Error(msg);
      }
      setPhotoUrl(data.photoUrl);
      commit({ photoUrl: data.photoUrl });
      const kb = Math.max(1, Math.round(webp.size / 1024));
      setPhotoNote(np ? `सेभ भयो (${kb} KB)` : `Saved (${kb} KB)`);
    } catch (err) {
      const m = (err as Error).message;
      setSheetError(
        m === 'not-image' || m === 'bad-image'
          ? np ? 'यो फोटो खोल्न सकिएन। अर्को फोटो छान्नुहोस्।' : 'That file could not be read as a photo. Try another one.'
          : m
      );
    } finally {
      setPhotoBusy(null);
    }
  };

  const handlePhotoRemove = async () => {
    setSheetError(null);
    setPhotoNote(null);
    setPhotoBusy('removing');
    try {
      const res = await fetch('/api/profile/photo', { method: 'DELETE' });
      if (!res.ok) throw new Error();
      setPhotoUrl('');
      commit({ photoUrl: undefined });
    } catch {
      setSheetError(np ? 'फोटो हटाउन सकिएन।' : 'Could not remove the photo.');
    } finally {
      setPhotoBusy(null);
    }
  };

  const handleCategoryToggle = (cat: VacancyCategory) => {
    let next = preferredCategories;
    if (preferredCategories.includes(cat)) {
      if (preferredCategories.length <= 1) return;
      next = preferredCategories.filter((c) => c !== cat);
    } else {
      next = [...preferredCategories, cat];
    }
    setPreferredCategories(next);
    commit({ preferredCategories: next });
  };


  // ---- derived view data ----
  const tr = (en: string, npText: string) => (np ? npText : en);
  const provinceName = (id: string) => {
    const p = NEPAL_PROVINCES.find((x) => x.id === id);
    if (!p) return id;
    return np ? p.nameNp : p.nameEn.replace(/\s*\(.*\)\s*$/, '').replace(/\s+Province$/, '');
  };
  const districtName = (n: string) => {
    if (!np || !n) return n;
    return NEPAL_DISTRICTS.find((d) => d.name === n)?.nameNp || n;
  };
  const qual = QUAL_CHOICES.find((q) => q.value === qualificationLevel);
  const qualLabel = qual ? (np ? qual.np : qual.en) : qualificationLevel;
  const has = (v: unknown) => String(v ?? '').trim() !== '';

  const completionFields = [name, email, phone, dateOfBirth, district, municipality, fieldOfStudy, graduationYear, institution, preferredExam, resumeText];
  const pct = Math.round((completionFields.filter(has).length / completionFields.length) * 100);
  const nudges: [unknown, FieldKey, string, string, string, string][] = [
    [name, 'name', 'Tell me your name first.', 'पहिले आफ्नो नाम लेख्नुहोस्।', 'Add name', 'नाम थप्नुहोस्'],
    [district, 'district', 'Add your district to see jobs near you.', 'नजिकका जागिर हेर्न आफ्नो जिल्ला थप्नुहोस्।', 'Add district', 'जिल्ला थप्नुहोस्'],
    [fieldOfStudy, 'field', 'Add what you studied to see jobs that fit your degree.', 'डिग्री मिल्ने जागिर हेर्न पढेको विषय थप्नुहोस्।', 'Add subject', 'विषय थप्नुहोस्'],
    [dateOfBirth, 'dob', 'Add your birthday so I can check age limits for you.', 'उमेर हद जाँच्न जन्म मिति थप्नुहोस्।', 'Add birthday', 'जन्म मिति थप्नुहोस्'],
    [phone, 'phone', 'Add your phone so we can remind you before deadlines.', 'म्याद अघि सम्झाउन फोन नम्बर थप्नुहोस्।', 'Add phone', 'फोन थप्नुहोस्'],
    [preferredExam, 'exam', 'Pick the exam you want to pass.', 'तपाईं कुन परीक्षा पास गर्न चाहनुहुन्छ? छान्नुहोस्।', 'Pick exam', 'परीक्षा छान्नुहोस्'],
    [municipality, 'municipality', 'Add your municipality for local-level jobs.', 'स्थानीय तहका जागिरका लागि नगरपालिका थप्नुहोस्।', 'Add municipality', 'नगरपालिका थप्नुहोस्'],
    [institution, 'institution', 'Add your college to finish your study details.', 'पढाइ विवरण पूरा गर्न कलेज थप्नुहोस्।', 'Add college', 'कलेज थप्नुहोस्'],
    [graduationYear, 'gradYear', 'Add the year you passed.', 'उत्तीर्ण वर्ष थप्नुहोस्।', 'Add year', 'वर्ष थप्नुहोस्'],
    [email, 'email', 'Add your email for reminders.', 'सूचनाका लागि इमेल थप्नुहोस्।', 'Add email', 'इमेल थप्नुहोस्'],
    [resumeText, 'bio', 'Almost done! Write one line about yourself.', 'झन्डै पूरा! आफ्नो बारेमा एक लाइन लेख्नुहोस्।', 'Write it', 'लेख्नुहोस्']
  ];
  const nudge = nudges.find(([v]) => !has(v));
  const initials = (name || email || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?';
  const facts = [qualLabel, district ? districtName(district) : provinceName(province)].filter(Boolean) as string[];
  const addLabel = tr('Add', 'थप्नुहोस्');
  const exam = examChoice(preferredExam);
  const examArt = exam?.art || guessExamArt(preferredExam);

  const meta: Record<FieldKey, { title: string; why: string }> = {
    name: { title: np ? 'पूरा नाम' : 'Full name', why: np ? 'प्रमाणपत्रमा जस्तै लेख्नुहोस्।' : 'As it appears on your certificates.' },
    email: { title: np ? 'इमेल' : 'Email', why: np ? 'म्याद र सूचनाका लागि।' : 'For deadline reminders and notices.' },
    phone: { title: np ? 'फोन नम्बर' : 'Phone number', why: np ? 'तपाईं र हाम्रो टोलीले मात्र देख्छ।' : 'Only you and our team can see it.' },
    dob: { title: np ? 'जन्म मिति' : 'Date of birth', why: np ? 'उमेर हद जाँच गर्न प्रयोग हुन्छ।' : 'Used to check age limits on vacancies.' },
    photo: { title: np ? 'प्रोफाइल फोटो' : 'Profile photo', why: np ? 'फोटो छान्नुहोस्। हामी यसलाई सानो बनाएर सेभ गर्छौं।' : 'Pick a photo. We shrink it to a small file before saving.' },
    province: { title: np ? 'प्रदेश' : 'Province', why: np ? 'प्रदेश लोक सेवाले स्थायी बासिन्दालाई प्राथमिकता दिन्छ।' : 'Pradesh Lok Sewa vacancies favour permanent residents.' },
    district: { title: np ? 'जिल्ला' : 'District', why: np ? 'नजिकका भर्ना देखाउन।' : 'We use this to show vacancies posted near you.' },
    municipality: { title: np ? 'नगरपालिका र वडा' : 'Municipality and ward', why: np ? 'स्थानीय तहका भर्नाका लागि।' : 'For local-level vacancies.' },
    qualification: { title: np ? 'उच्चतम योग्यता' : 'Highest qualification', why: np ? 'तपाईं योग्य हुने भर्ना देखाउन।' : 'Decides which vacancies you are eligible for.' },
    field: { title: np ? 'पढेको विषय' : 'What you studied', why: np ? 'एउटा छान्नुहोस् वा आफैं लेख्नुहोस्।' : 'Tap one, or type your own.' },
    gradYear: { title: np ? 'उत्तीर्ण वर्ष' : 'Year you passed', why: np ? 'वि.सं. वा ई.सं.' : 'B.S. or A.D. is fine.' },
    institution: { title: np ? 'कलेज / विश्वविद्यालय' : 'College / university', why: np ? 'जस्तै: त्रिभुवन विश्वविद्यालय।' : 'For example Tribhuvan University.' },
    exam: { title: np ? 'मेरो लक्षित परीक्षा' : 'My target exam', why: np ? 'तपाईंले पास गर्न चाहेको परीक्षा छान्नुहोस्।' : 'Tap the exam you want to pass.' },
    org: { title: np ? 'मनपर्ने संस्था' : 'Preferred organisation', why: np ? 'ऐच्छिक।' : 'Optional.' },
    posting: { title: np ? 'काम गर्न चाहेको ठाउँ' : 'Where I want to work', why: np ? 'कहाँ काम गर्न चाहनुहुन्छ?' : 'Where would you like to work?' },
    bio: { title: np ? 'मेरो बारेमा' : 'About me', why: np ? 'छोटो परिचय, ऐच्छिक।' : 'A short summary. Optional.' }
  };

  const renderEditor = (k: FieldKey) => {
    const f = (id: string, label: string, el: React.ReactNode) => (
      <div className="ss-field">
        <label htmlFor={id}>{label}</label>
        {el}
      </div>
    );
    switch (k) {
      case 'name':
        return f('pf-name', meta.name.title, <input id="pf-name" autoFocus className="ss-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Nitesh Gupta" />);
      case 'email':
        return f('pf-email', meta.email.title, <input id="pf-email" autoFocus type="email" className="ss-input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" />);
      case 'phone':
        return f('pf-phone', meta.phone.title, <input id="pf-phone" autoFocus type="tel" inputMode="tel" className="ss-input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98XXXXXXXX" />);
      case 'dob':
        return (
          <>
            {f('pf-dob', meta.dob.title, (
              <input
                id="pf-dob"
                type="date"
                className="ss-input"
                value={dateOfBirth}
                onChange={(e) => {
                  setDateOfBirth(e.target.value);
                  if (e.target.value) {
                    const birthYear = new Date(e.target.value).getFullYear();
                    const currentYear = new Date().getFullYear();
                    if (birthYear > 1940 && birthYear < currentYear) setAge(currentYear - birthYear);
                  }
                }}
              />
            ))}
            {f('pf-age', np ? 'उमेर' : 'Age', <input id="pf-age" type="number" min={16} max={65} className="ss-input" value={age} onChange={(e) => setAge(Number(e.target.value))} />)}
          </>
        );
      case 'photo':
        return (
          <div className="flex items-center gap-4">
            <span className="pf-avatar flex-none">
              {photoUrl ? <img src={photoUrl} alt="" referrerPolicy="no-referrer" /> : initials}
            </span>
            <div className="flex flex-col items-start gap-2 min-w-0">
              <label className={`ss-btn inline-flex items-center gap-2 ${photoBusy ? 'opacity-60 pointer-events-none' : ''}`} style={{ cursor: 'pointer' }}>
                <Camera className="w-4 h-4" />
                {photoBusy === 'compressing'
                  ? np ? 'सानो बनाउँदै…' : 'Compressing…'
                  : photoBusy === 'uploading'
                    ? np ? 'अपलोड हुँदै…' : 'Uploading…'
                    : photoUrl ? np ? 'अर्को फोटो छान्नुहोस्' : 'Choose another photo' : np ? 'फोटो छान्नुहोस्' : 'Choose a photo'}
                <input
                  id="pf-photo"
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  disabled={!!photoBusy}
                  onChange={(e) => {
                    void handlePhotoPick(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>
              {photoUrl && (
                <button type="button" className="text-sm text-ink-soft underline disabled:opacity-60 min-h-[36px]" disabled={!!photoBusy} onClick={() => void handlePhotoRemove()}>
                  {photoBusy === 'removing' ? (np ? 'हटाउँदै…' : 'Removing…') : np ? 'फोटो हटाउनुहोस्' : 'Remove photo'}
                </button>
              )}
              {photoNote && <span className="text-xs text-ink-soft" role="status">{photoNote}</span>}
            </div>
          </div>
        );
      case 'province':
        return (
          <div className="pf-pick-grid" role="group" aria-label={meta.province.title}>
            {NEPAL_PROVINCES.filter((p) => p.id !== 'All Nepal').map((p, i) => (
              <button
                key={p.id}
                type="button"
                className="pf-pick"
                aria-pressed={province === p.id}
                onClick={() => {
                  setProvince(p.id);
                  if (!NEPAL_DISTRICTS.some((d) => d.province === p.id && d.name === district)) setDistrict('');
                }}
              >
                <span className="pf-num">{num(i + 1, lang)}</span>
                {provinceName(p.id)}
              </button>
            ))}
          </div>
        );
      case 'district':
        return (
          <>
            <p className="pf-mini-label" style={{ paddingLeft: 0 }}>
              {tr('Districts in', 'प्रदेश:')} {provinceName(province)} ·{' '}
              <button type="button" className="underline" onClick={() => setEditing('province')}>{tr('change province', 'प्रदेश बदल्नुहोस्')}</button>
            </p>
            <div className="pf-pick-grid three" role="group" aria-label={meta.district.title}>
              {availableDistricts.map((d) => (
                <button key={d.name} type="button" className="pf-pick" aria-pressed={district === d.name} onClick={() => setDistrict(d.name)}>
                  {np ? d.nameNp : d.name}
                </button>
              ))}
            </div>
          </>
        );
      case 'municipality':
        return (
          <>
            {f('pf-mun', np ? 'नगरपालिका / गाउँपालिका' : 'Municipality', <input id="pf-mun" autoFocus className="ss-input" value={municipality} onChange={(e) => setMunicipality(e.target.value)} placeholder="e.g. Lalitpur Metropolitan City" />)}
            {f('pf-ward', np ? 'वडा नम्बर' : 'Ward no.', <input id="pf-ward" type="number" min={1} max={35} className="ss-input" value={ward} onChange={(e) => setWard(e.target.value)} placeholder="e.g. 10" />)}
          </>
        );
      case 'qualification':
        return (
          <div className="pf-pick-grid" role="group" aria-label={meta.qualification.title}>
            {QUAL_CHOICES.map((q) => (
              <button key={q.value} type="button" className="pf-pick" aria-pressed={qualificationLevel === q.value} onClick={() => setQualificationLevel(q.value)}>
                {np ? q.np : q.en}
                <small>{np ? q.subNp : q.sub}</small>
              </button>
            ))}
          </div>
        );
      case 'field':
        return (
          <>
            <div className="pf-chips" style={{ paddingLeft: 0 }}>
              {FIELD_SUGGESTIONS.map(([en, npl]) => (
                <button key={en} type="button" className="pf-chip" aria-pressed={fieldOfStudy.trim().toLowerCase() === en.toLowerCase()} onClick={() => setFieldOfStudy(en)}>
                  {np ? npl : en}
                </button>
              ))}
            </div>
            {f('pf-field', tr('Or type it', 'वा आफैं लेख्नुहोस्'), <input id="pf-field" className="ss-input" value={fieldOfStudy} onChange={(e) => setFieldOfStudy(e.target.value)} placeholder="e.g. Statistics" />)}
          </>
        );
      case 'gradYear':
        return f('pf-grad', meta.gradYear.title, <input id="pf-grad" autoFocus className="ss-input" value={graduationYear} onChange={(e) => setGraduationYear(e.target.value)} placeholder="e.g. 2080 B.S." />);
      case 'institution':
        return f('pf-inst', meta.institution.title, <input id="pf-inst" autoFocus className="ss-input" value={institution} onChange={(e) => setInstitution(e.target.value)} placeholder="e.g. Tribhuvan University" />);
      case 'exam':
        return (
          <div className="pf-pick-grid three" role="group" aria-label={meta.exam.title}>
            {EXAM_CHOICES.map((x) => (
              <button key={x.value} type="button" className="pf-pick" aria-pressed={preferredExam === x.value} onClick={() => setPreferredExam(x.value)} title={x.value}>
                <ExamArt art={x.art} />
                <span className="leading-tight">{np ? x.np : x.en}</span>
              </button>
            ))}
          </div>
        );
      case 'org':
        return f('pf-org', meta.org.title, <input id="pf-org" autoFocus className="ss-input" value={preferredOrganization} onChange={(e) => setPreferredOrganization(e.target.value)} placeholder="e.g. Nepal Rastra Bank" />);
      case 'posting':
        return (
          <>
            {f('pf-pprov', np ? 'प्रदेश' : 'Province', (
              <select
                id="pf-pprov"
                className="ss-input"
                value={preferredProvince}
                onChange={(e) => {
                  setPreferredProvince(e.target.value as Province);
                  setPreferredDistrict('');
                }}
              >
                {NEPAL_PROVINCES.map((p) => <option key={p.id} value={p.id}>{np ? p.nameNp : p.nameEn}</option>)}
              </select>
            ))}
            {preferredProvince !== 'All Nepal' && f('pf-pdist', np ? 'जिल्ला (ऐच्छिक)' : 'District (optional)', (
              <select id="pf-pdist" className="ss-input" value={preferredDistrict} onChange={(e) => setPreferredDistrict(e.target.value)}>
                <option value="">{np ? 'कुनै पनि' : 'Any district'}</option>
                {preferredAvailableDistricts.map((d) => <option key={d.name} value={d.name}>{np ? d.nameNp : d.name}</option>)}
              </select>
            ))}
          </>
        );
      case 'bio':
        return f('pf-bio', meta.bio.title, <textarea id="pf-bio" autoFocus rows={4} className="ss-input" value={resumeText} onChange={(e) => setResumeText(e.target.value)} placeholder={np ? 'योग्यता, अनुभव वा लक्ष्य…' : 'Qualifications, experience or goals…'} />);
    }
  };

  const wideSheet = editing === 'exam' || editing === 'district' || editing === 'province' || editing === 'qualification' || editing === 'field';
  const sub = !!userProfile.isSubscriber;
  const planName = userProfile.subscriptionPlan || (sub ? tr('Premium', 'प्रिमियम') : tr('Free plan', 'निःशुल्क योजना'));
  const showPlan = sub || has(userProfile.subscriptionPlan);
  const expiry = userProfile.subscriptionExpiry ? new Date(userProfile.subscriptionExpiry) : null;
  const ring = pct >= 100 ? '#12a150' : pct >= 60 ? '#e8920c' : '#f97316';

  return (
    <div
      className="ss fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-ink/30 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={np ? 'प्रोफाइल' : 'Profile'}
        className="pf-shell relative w-full sm:max-w-2xl max-h-[94vh] flex flex-col overflow-hidden rounded-t-[28px] sm:rounded-[28px]"
        style={{ boxShadow: 'var(--ss-shadow-soft)' }}
      >
        <div className="flex items-center justify-between px-4 pt-3">
          <h2 className="font-display text-[15px] font-semibold text-slate-600 dark:text-slate-300 pl-1">{tr('My profile', 'मेरो प्रोफाइल')}</h2>
          <button type="button" className="ss-icon-btn" style={{ width: 44, height: 44 }} onClick={onClose} aria-label={np ? 'बन्द गर्नुहोस्' : 'Close'}>
            <X />
          </button>
        </div>

        <div className="overflow-y-auto px-3 sm:px-5 pb-6">
          {/* Header card */}
          <section className="rc-paper pf-hero">
            <span className="rc-tape" style={{ ['--tape' as string]: '#bfe0f7' } as React.CSSProperties} />
            <div className="pf-hero-top">
              <div className="flex flex-col items-center flex-none">
                <SketchRing value={pct} size={112} color={ring} label={tr(`Profile ${pct}% complete`, `प्रोफाइल ${num(pct, lang)}% पूरा`)}>
                  <button type="button" className="pf-avatar-btn" onClick={() => openSheet('photo')} aria-label={np ? 'फोटो बदल्नुहोस्' : 'Change photo'}>
                    <span className="pf-avatar">{photoUrl ? <img src={photoUrl} alt="" referrerPolicy="no-referrer" /> : initials}</span>
                    <span className="pf-cam" style={{ right: -2, bottom: -2 }}><Camera /></span>
                  </button>
                </SketchRing>
                <span className="pf-pct">{num(pct, lang)}% {tr('done', 'पूरा')}</span>
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="pf-name">{name || (np ? 'तपाईंको नाम' : 'Your name')}</h2>
                {email && <p className="pf-sub">{email}</p>}
                {facts.length > 0 && (
                  <div className="pf-facts">
                    {facts.map((x) => <span key={x} className="pf-fact">{x}</span>)}
                    {sub && (
                      <span className="pf-fact inline-flex items-center gap-1" style={{ background: '#fef3c7', borderColor: '#f59e0b', color: '#92400e' }}>
                        <Crown className="w-3.5 h-3.5" /> {planName}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            {userProfile.status === 'suspended' && (
              <div className="ss-error mt-4">
                {np ? 'तपाईंको खाता निलम्बित छ।' : 'Your account is suspended. Contact support to restore it.'}
              </div>
            )}

            <div className="pf-coach">
              {nudge ? (
                <Coach
                  pose="search"
                  text={np ? nudge[3] : nudge[2]}
                  action={
                    <button type="button" className="pf-cta" onClick={() => openSheet(nudge[1])}>
                      <Plus strokeWidth={3} /> {np ? nudge[5] : nudge[4]}
                    </button>
                  }
                />
              ) : (
                <Coach pose="cheer" text={tr('Your profile is complete! I will show jobs that fit you.', 'प्रोफाइल पूरा भयो! अब म तपाईंलाई मिल्ने जागिर देखाउँछु।')} />
              )}
            </div>
          </section>

          {quizAttempts && <ProgressStrip attempts={quizAttempts} lang={lang} onOpen={onOpenProgress} />}

          <div className="pf-grid">
            <PictureCard tone="lav" icon={<User />} title={tr('About me', 'मेरो बारेमा')} done={[name, email, phone, dateOfBirth].filter(has).length} total={4} lang={lang}>
              <FieldRow icon={<User />} label={meta.name.title} value={name} addLabel={addLabel} onClick={() => openSheet('name')} />
              <FieldRow icon={<Mail />} label={meta.email.title} value={email} addLabel={addLabel} onClick={() => openSheet('email')} />
              <FieldRow icon={<Phone />} label={meta.phone.title} value={phone} addLabel={addLabel} onClick={() => openSheet('phone')} />
              <FieldRow icon={<Cake />} label={meta.dob.title} value={dateOfBirth ? `${dateOfBirth}${age ? ` · ${tr(`${age} yrs`, `${num(age, lang)} वर्ष`)}` : ''}` : ''} addLabel={addLabel} onClick={() => openSheet('dob')} />
            </PictureCard>

            <PictureCard tone="blue" icon={<MapPin />} title={tr('Where I live', 'म बस्ने ठाउँ')} done={[province, district, municipality].filter(has).length} total={3} lang={lang} delay={60}>
              <FieldRow icon={<MapIcon />} label={meta.province.title} value={provinceName(province)} addLabel={addLabel} onClick={() => openSheet('province')} />
              <FieldRow icon={<MapPin />} label={meta.district.title} value={districtName(district)} addLabel={addLabel} onClick={() => openSheet('district')} />
              <FieldRow icon={<Home />} label={np ? 'नगरपालिका / वडा' : 'Municipality / ward'} value={municipality ? `${municipality}${ward ? `-${ward}` : ''}` : ''} addLabel={addLabel} onClick={() => openSheet('municipality')} />
            </PictureCard>

            <PictureCard tone="peach" icon={<GraduationCap />} title={tr('My study', 'मेरो पढाइ')} done={[qualificationLevel, fieldOfStudy, graduationYear, institution].filter(has).length} total={4} lang={lang} delay={120}>
              <div className="pf-mini-label">{tr('Highest pass', 'सबैभन्दा माथिल्लो पढाइ')}</div>
              <div className="pf-chips" role="group" aria-label={meta.qualification.title}>
                {QUAL_CHOICES.map((q) => (
                  <button
                    key={q.value}
                    type="button"
                    className="pf-chip"
                    aria-pressed={qualificationLevel === q.value}
                    onClick={() => {
                      if (qualificationLevel === q.value) return;
                      setQualificationLevel(q.value);
                      commit({ qualificationLevel: q.value });
                    }}
                  >
                    {qualificationLevel === q.value && <Check strokeWidth={3} />}
                    {np ? q.np : q.en}
                  </button>
                ))}
              </div>
              <FieldRow icon={<BookOpen />} label={meta.field.title} value={fieldOfStudy} addLabel={addLabel} onClick={() => openSheet('field')} />
              <FieldRow icon={<Calendar />} label={meta.gradYear.title} value={graduationYear} addLabel={addLabel} onClick={() => openSheet('gradYear')} />
              <FieldRow icon={<School />} label={meta.institution.title} value={institution} addLabel={addLabel} onClick={() => openSheet('institution')} />
            </PictureCard>

            <PictureCard tone="mint" icon={<Target />} title={tr('My exam goal', 'मेरो परीक्षा लक्ष्य')} done={[preferredExam, preferredOrganization, resumeText].filter(has).length} total={3} lang={lang} delay={180}>
              <button type="button" className="pf-goal" onClick={() => openSheet('exam')}>
                <ExamArt art={examArt} />
                <span className="min-w-0 flex-1">
                  <span className="pf-goal-sub">{tr('I want to pass', 'म पास गर्न चाहन्छु')}</span>
                  <span className="pf-goal-name">{exam ? (np ? exam.np : exam.en) : preferredExam || tr('Pick an exam', 'परीक्षा छान्नुहोस्')}</span>
                </span>
                <PenLine className="w-5 h-5 text-slate-500 flex-none" />
              </button>
              <div className="pf-mini-label" style={{ marginTop: 6 }}>{tr('Show me jobs in', 'मलाई यी जागिर देखाउनुहोस्')}</div>
              <div className="pf-chips" role="group">
                {AVAILABLE_CATEGORIES.map((cat) => {
                  const on = preferredCategories.includes(cat);
                  return (
                    <button key={cat} type="button" className="pf-chip" aria-pressed={on} onClick={() => handleCategoryToggle(cat)}>
                      {on && <Check strokeWidth={3} />}
                      {np ? CATEGORY_NP[cat] || cat : cat}
                    </button>
                  );
                })}
              </div>
              <FieldRow icon={<Building2 />} label={np ? 'मनपर्ने संस्था' : 'Favourite office'} value={preferredOrganization} addLabel={addLabel} onClick={() => openSheet('org')} />
              <FieldRow icon={<Briefcase />} label={meta.posting.title} value={preferredDistrict ? districtName(preferredDistrict) : provinceName(preferredProvince)} addLabel={addLabel} onClick={() => openSheet('posting')} />
              <FieldRow icon={<PenLine />} label={meta.bio.title} value={resumeText} addLabel={addLabel} onClick={() => openSheet('bio')} />
            </PictureCard>
          </div>

          {showPlan && (
            <section className="pf-card sky mt-4 flex items-center gap-3">
              <span className="pf-card-icon" style={sub ? { background: '#fef3c7', color: '#92400e' } : undefined}><Crown /></span>
              <div className="min-w-0">
                <div className="text-[12.5px] text-slate-600 dark:text-slate-300">{tr('My plan', 'मेरो योजना')}</div>
                <div className="font-semibold text-[15px] text-slate-900 dark:text-white">
                  {planName}
                  {sub && expiry && !Number.isNaN(expiry.getTime()) && (
                    <span className="font-normal text-[13px] text-slate-600 dark:text-slate-300">
                      {' · '}{tr('until', 'सम्म')} {expiry.toLocaleDateString(np ? 'ne-NP' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </span>
                  )}
                </div>
              </div>
            </section>
          )}

          <p className="ss-fine" style={{ marginTop: 18, fontSize: 12 }}>
            {np ? 'तपाईं र हाम्रो टोलीले मात्र यो देख्न सक्छ।' : 'Only you and our team can see your profile.'}
          </p>
        </div>

        {editing && (
          <div
            className="absolute inset-0 flex items-end sm:items-center justify-center bg-ink/30"
            onClick={(e) => {
              if (e.target === e.currentTarget) closeSheet();
            }}
          >
            <form className={`ss-sheet pf-sheet ${wideSheet ? 'wide' : ''}`} onSubmit={saveSheet}>
              <div className="ss-grabber sm:hidden" />
              <h3>{meta[editing].title}</h3>
              <p className="why">{meta[editing].why}</p>
              {renderEditor(editing)}
              {sheetError && <div className="ss-error">{sheetError}</div>}
              <div className="ss-btns">
                <button type="button" className="ss-btn quiet" onClick={closeSheet}>{np ? 'रद्द' : 'Cancel'}</button>
                {editing === 'photo' ? (
                  <button type="button" className="ss-btn" disabled={!!photoBusy} onClick={() => { setPhotoNote(null); setEditing(null); }}>{np ? 'भयो' : 'Done'}</button>
                ) : (
                  <button type="submit" className="ss-btn">{np ? 'सेभ' : 'Save'}</button>
                )}
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};

type FieldKey =
  | 'name' | 'email' | 'phone' | 'dob' | 'photo'
  | 'province' | 'district' | 'municipality'
  | 'qualification' | 'field' | 'gradYear' | 'institution'
  | 'exam' | 'org' | 'posting' | 'bio';
