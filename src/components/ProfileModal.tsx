import React, { useState, useMemo } from 'react';
import { X, Check, ChevronRight } from 'lucide-react';
import { UserProfile, QualificationLevel, Province, VacancyCategory, Language } from '../types';
import { NEPAL_DISTRICTS, NEPAL_PROVINCES } from '../data/nepalLocations';
import { compressAvatar } from '../lib/compressAvatar';

interface ProfileModalProps {
  userProfile: UserProfile;
  lang: Language;
  onClose: () => void;
  onSave: (updated: UserProfile) => void;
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

const EXAM_PREFERENCE_OPTIONS = [
  'Lok Sewa (PSC) - Gazetted Section Officer (Adhikrit)',
  'Lok Sewa (PSC) - Nayab Subba (Non-Gazetted 1st)',
  'Lok Sewa (PSC) - Kharidar (Non-Gazetted 2nd)',
  'Banking - Officer / Assistant Level (NRB, RBB, NBL, ADBL)',
  'Teacher Service Commission (TSC) - Secondary / Lower Secondary',
  'Nepal Police / Armed Police Force (APF) - Inspector / Sub-Inspector',
  'Public Corporation / NEA / NTC / Civil Aviation (CAAN)',
  'Health Services / Staff Nurse / Medical Officer',
  'Other Federal / Provincial Public Service Exams'
];

export const ProfileModal: React.FC<ProfileModalProps> = ({
  userProfile,
  lang,
  onClose,
  onSave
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
  const provinceName = (id: string) => {
    const p = NEPAL_PROVINCES.find((x) => x.id === id);
    if (!p) return id;
    return np ? p.nameNp : p.nameEn.replace(/\s*\(.*\)\s*$/, '').replace(/\s+Province$/, '');
  };
  const shortQual: Record<string, string> = {
    'SEE/SLC': 'SEE/SLC',
    '+2 High School': '+2',
    'Bachelor Degree': np ? 'स्नातक' : "Bachelor's",
    'Master Degree': np ? 'स्नातकोत्तर' : "Master's",
    'MPhil/PhD': 'MPhil/PhD'
  };
  const completionFields = [name, email, phone, dateOfBirth, district, municipality, fieldOfStudy, graduationYear, institution, preferredExam, resumeText];
  const pct = Math.round((completionFields.filter((v) => String(v || '').trim()).length / completionFields.length) * 100);
  const nudges: [string, FieldKey, string, string][] = [
    [district, 'district', 'Add your district so I can show vacancies posted near you.', 'तपाईंको नजिकका भर्ना देखाउन जिल्ला थप्नुहोस्।'],
    [fieldOfStudy, 'field', 'Add your field of study to see jobs that match your degree.', 'डिग्री अनुसार जागिर हेर्न अध्ययनको विषय थप्नुहोस्।'],
    [phone, 'phone', 'Add your phone number so we can reach you about deadlines.', 'म्याद सम्बन्धी जानकारीका लागि फोन नम्बर थप्नुहोस्।'],
    [dateOfBirth, 'dob', 'Add your date of birth so I can check age limits for you.', 'उमेर हद जाँच गर्न जन्म मिति थप्नुहोस्।'],
    [institution, 'institution', 'Add your institution to finish your education details.', 'शैक्षिक विवरण पूरा गर्न शिक्षण संस्था थप्नुहोस्।']
  ];
  const nudge = nudges.find(([v]) => !String(v || '').trim());
  const initials = (name || email || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?';
  const facts = [fieldOfStudy || shortQual[qualificationLevel], provinceName(province), district].filter(Boolean) as string[];

  const add = np ? 'थप्नुहोस्' : 'Add';
  const Row = ({ k, label, value }: { k: FieldKey; label: string; value?: string | number | null }) => {
    const has = value !== undefined && value !== null && String(value).trim() !== '';
    return (
      <button type="button" className="ss-item" onClick={() => openSheet(k)}>
        <span className="k">{label}</span>
        <span className={`v ${has ? '' : 'add'}`}>{has ? value : add}</span>
        <ChevronRight />
      </button>
    );
  };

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
    field: { title: np ? 'अध्ययनको विषय' : 'Field of study', why: np ? 'जस्तै: तथ्याङ्कशास्त्र, व्यवस्थापन।' : 'For example Statistics, Management, Civil Engineering.' },
    gradYear: { title: np ? 'उत्तीर्ण वर्ष' : 'Graduation year', why: np ? 'वि.सं. वा ई.सं.' : 'B.S. or A.D. is fine.' },
    institution: { title: np ? 'शिक्षण संस्था' : 'Institution', why: np ? 'जस्तै: त्रिभुवन विश्वविद्यालय।' : 'For example Tribhuvan University.' },
    exam: { title: np ? 'लक्षित परीक्षा' : 'Target exam', why: np ? 'तयारी सुझावका लागि।' : 'Shapes your study suggestions.' },
    org: { title: np ? 'मनपर्ने संस्था' : 'Preferred organisation', why: np ? 'ऐच्छिक।' : 'Optional.' },
    posting: { title: np ? 'कार्यक्षेत्र' : 'Preferred posting', why: np ? 'कहाँ काम गर्न चाहनुहुन्छ?' : 'Where would you like to work?' },
    bio: { title: np ? 'तपाईंको बारेमा' : 'About you', why: np ? 'छोटो परिचय, ऐच्छिक।' : 'A short summary. Optional.' }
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
        return f('pf-phone', meta.phone.title, <input id="pf-phone" autoFocus type="tel" className="ss-input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98XXXXXXXX" />);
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
            <span className="ss-avatar flex-none">
              {photoUrl ? <img src={photoUrl} alt="" referrerPolicy="no-referrer" /> : initials}
            </span>
            <div className="flex flex-col items-start gap-2 min-w-0">
              <label className={`ss-btn ${photoBusy ? 'opacity-60 pointer-events-none' : ''}`} style={{ cursor: 'pointer' }}>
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
                <button type="button" className="text-sm text-ink-soft underline disabled:opacity-60" disabled={!!photoBusy} onClick={() => void handlePhotoRemove()}>
                  {photoBusy === 'removing' ? (np ? 'हटाउँदै…' : 'Removing…') : np ? 'फोटो हटाउनुहोस्' : 'Remove photo'}
                </button>
              )}
              {photoNote && <span className="text-xs text-ink-soft" role="status">{photoNote}</span>}
            </div>
          </div>
        );
      case 'province':
        return f('pf-prov', meta.province.title, (
          <select
            id="pf-prov"
            className="ss-input"
            value={province}
            onChange={(e) => {
              const newProv = e.target.value as Province;
              setProvince(newProv);
              if (!NEPAL_DISTRICTS.some((d) => d.province === newProv && d.name === district)) setDistrict('');
            }}
          >
            {NEPAL_PROVINCES.filter((p) => p.id !== 'All Nepal').map((p) => (
              <option key={p.id} value={p.id}>{p.nameEn} ({p.nameNp})</option>
            ))}
          </select>
        ));
      case 'district':
        return f('pf-dist', `${meta.district.title} · ${provinceName(province)}`, (
          <select id="pf-dist" className="ss-input" value={district} onChange={(e) => setDistrict(e.target.value)}>
            <option value="">{np ? 'जिल्ला छान्नुहोस्' : 'Choose a district'}</option>
            {availableDistricts.map((d) => (
              <option key={d.name} value={d.name}>{d.name} ({d.nameNp})</option>
            ))}
          </select>
        ));
      case 'municipality':
        return (
          <>
            {f('pf-mun', np ? 'नगरपालिका / गाउँपालिका' : 'Municipality', <input id="pf-mun" autoFocus className="ss-input" value={municipality} onChange={(e) => setMunicipality(e.target.value)} placeholder="e.g. Lalitpur Metropolitan City" />)}
            {f('pf-ward', np ? 'वडा नम्बर' : 'Ward no.', <input id="pf-ward" type="number" min={1} max={35} className="ss-input" value={ward} onChange={(e) => setWard(e.target.value)} placeholder="e.g. 10" />)}
          </>
        );
      case 'qualification':
        return f('pf-qual', meta.qualification.title, (
          <select id="pf-qual" className="ss-input" value={qualificationLevel} onChange={(e) => setQualificationLevel(e.target.value as QualificationLevel)}>
            <option value="SEE/SLC">SEE/SLC (Class 10)</option>
            <option value="+2 High School">+2 / Intermediate (Class 12)</option>
            <option value="Bachelor Degree">Bachelor's degree</option>
            <option value="Master Degree">Master's degree</option>
            <option value="MPhil/PhD">MPhil / PhD</option>
          </select>
        ));
      case 'field':
        return f('pf-field', meta.field.title, <input id="pf-field" autoFocus className="ss-input" value={fieldOfStudy} onChange={(e) => setFieldOfStudy(e.target.value)} placeholder="e.g. Statistics" />);
      case 'gradYear':
        return f('pf-grad', meta.gradYear.title, <input id="pf-grad" autoFocus className="ss-input" value={graduationYear} onChange={(e) => setGraduationYear(e.target.value)} placeholder="e.g. 2080 B.S." />);
      case 'institution':
        return f('pf-inst', meta.institution.title, <input id="pf-inst" autoFocus className="ss-input" value={institution} onChange={(e) => setInstitution(e.target.value)} placeholder="e.g. Tribhuvan University" />);
      case 'exam':
        return f('pf-exam', meta.exam.title, (
          <select id="pf-exam" className="ss-input" value={preferredExam} onChange={(e) => setPreferredExam(e.target.value)}>
            {EXAM_PREFERENCE_OPTIONS.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
        ));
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
                {NEPAL_PROVINCES.map((p) => <option key={p.id} value={p.id}>{p.nameEn}</option>)}
              </select>
            ))}
            {preferredProvince !== 'All Nepal' && f('pf-pdist', np ? 'जिल्ला (ऐच्छिक)' : 'District (optional)', (
              <select id="pf-pdist" className="ss-input" value={preferredDistrict} onChange={(e) => setPreferredDistrict(e.target.value)}>
                <option value="">{np ? 'कुनै पनि' : 'Any district'}</option>
                {preferredAvailableDistricts.map((d) => <option key={d.name} value={d.name}>{d.name}</option>)}
              </select>
            ))}
          </>
        );
      case 'bio':
        return f('pf-bio', meta.bio.title, <textarea id="pf-bio" autoFocus rows={4} className="ss-input" value={resumeText} onChange={(e) => setResumeText(e.target.value)} placeholder={np ? 'योग्यता, अनुभव वा लक्ष्य…' : 'Qualifications, experience or goals…'} />);
    }
  };

  const shortExam = preferredExam ? preferredExam.replace(/^Lok Sewa \(PSC\) - /, '').replace(/\s*\(.*?\)\s*/g, ' ').trim() : '';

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
        className="relative w-full sm:max-w-md max-h-[92vh] flex flex-col overflow-hidden rounded-t-[28px] sm:rounded-[28px]"
        style={{ background: 'var(--ss-canvas)', boxShadow: 'var(--ss-shadow-soft)' }}
      >
        <div className="flex justify-end px-3 pt-3">
          <button type="button" className="ss-icon-btn" onClick={onClose} aria-label={np ? 'बन्द गर्नुहोस्' : 'Close'}>
            <X />
          </button>
        </div>

        <div className="overflow-y-auto px-4 pb-6 -mt-4">
          <div className="ss-profile-head">
            <div className="ss-ring" style={{ ['--p' as string]: pct } as React.CSSProperties}>
              <button type="button" className="ss-avatar" onClick={() => openSheet('photo')} aria-label={np ? 'फोटो बदल्नुहोस्' : 'Change photo'}>
                {photoUrl ? <img src={photoUrl} alt="" referrerPolicy="no-referrer" /> : initials}
              </button>
              <span className="ss-pct">{pct}%</span>
            </div>
            <h2 className="ss-name">{name || (np ? 'तपाईंको नाम' : 'Your name')}</h2>
            {email && <p className="ss-sub">{email}</p>}
            {facts.length > 0 && (
              <div className="ss-chips">
                {facts.map((x) => <span key={x} className="ss-chip soft">{x}</span>)}
              </div>
            )}
            {userProfile.status === 'suspended' && (
              <div className="ss-error self-stretch text-left mt-2">
                {np ? 'तपाईंको खाता निलम्बित छ।' : 'Your account is suspended. Contact support to restore it.'}
              </div>
            )}
            {nudge && (
              <div className="ss-run self-stretch text-left mt-2">
                <button type="button" className="ss-bubble tail text-left" style={{ maxWidth: '100%', cursor: 'pointer' }} onClick={() => openSheet(nudge[1])}>
                  {np ? nudge[3] : nudge[2]}
                </button>
              </div>
            )}
          </div>

          <div className="ss-section">
            <div className="ss-group-label">{np ? 'व्यक्तिगत विवरण' : 'Personal'}</div>
            <div className="ss-group">
              <Row k="name" label={meta.name.title} value={name} />
              <Row k="email" label={meta.email.title} value={email} />
              <Row k="phone" label={meta.phone.title} value={phone} />
              <Row k="dob" label={meta.dob.title} value={dateOfBirth} />
            </div>
          </div>

          <div className="ss-section">
            <div className="ss-group-label">{np ? 'ठेगाना' : 'Address'}</div>
            <div className="ss-group">
              <Row k="province" label={meta.province.title} value={provinceName(province)} />
              <Row k="district" label={meta.district.title} value={district} />
              <Row k="municipality" label={np ? 'नगरपालिका' : 'Municipality'} value={municipality ? `${municipality}${ward ? `-${ward}` : ''}` : ''} />
            </div>
          </div>

          <div className="ss-section">
            <div className="ss-group-label">{np ? 'शिक्षा' : 'Education'}</div>
            <div className="ss-group">
              <Row k="qualification" label={np ? 'योग्यता' : 'Qualification'} value={shortQual[qualificationLevel] || qualificationLevel} />
              <Row k="field" label={meta.field.title} value={fieldOfStudy} />
              <Row k="gradYear" label={meta.gradYear.title} value={graduationYear} />
              <Row k="institution" label={meta.institution.title} value={institution} />
            </div>
          </div>

          <div className="ss-section">
            <div className="ss-group-label">{np ? 'परीक्षा लक्ष्य' : 'Exam goals'}</div>
            <div className="ss-chips" style={{ marginBottom: 12 }}>
              {AVAILABLE_CATEGORIES.map((cat) => {
                const on = preferredCategories.includes(cat);
                return (
                  <button key={cat} type="button" className="ss-chip" aria-pressed={on} onClick={() => handleCategoryToggle(cat)}>
                    {on && <Check />}
                    {cat}
                  </button>
                );
              })}
            </div>
            <div className="ss-group">
              <Row k="exam" label={meta.exam.title} value={shortExam} />
              <Row k="org" label={np ? 'संस्था' : 'Organisation'} value={preferredOrganization} />
              <Row k="posting" label={np ? 'कार्यक्षेत्र' : 'Posting'} value={preferredDistrict || provinceName(preferredProvince)} />
              <Row k="bio" label={meta.bio.title} value={resumeText ? (resumeText.length > 24 ? `${resumeText.slice(0, 24)}…` : resumeText) : ''} />
            </div>
          </div>

          <p className="ss-fine" style={{ marginTop: 20 }}>
            {np ? 'तपाईं र हाम्रो टोलीले मात्र यो देख्न सक्छ।' : 'Only you and our team can see your profile.'}
          </p>
        </div>

        {editing && (
          <div
            className="absolute inset-0 flex items-end sm:items-center justify-center bg-ink/20"
            onClick={(e) => {
              if (e.target === e.currentTarget) closeSheet();
            }}
          >
            <form className="ss-sheet" onSubmit={saveSheet}>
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
