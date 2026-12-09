import { useState, useEffect, useRef } from 'react';
import { supabase } from './supabaseClient';
import emailjs from '@emailjs/browser';
import './App.css';

// --- EMAILJS CONFIGURATION ---
const EMAILJS_SERVICE_ID = 'YOUR_SERVICE_ID';
const EMAILJS_TEMPLATE_ID = 'YOUR_TEMPLATE_ID';
const EMAILJS_PUBLIC_KEY = 'YOUR_PUBLIC_KEY';

// --- GIA REQUIRED DOCUMENTS ---
const GIA_DOCS_BY_PROJECT_TYPE = {
  'R&D Project': [
    'DOST FORM 4.A - Detailed R&D Project Proposal'
  ],
  'R&D Program': [
    'DOST FORM 3 - Detailed R&D Program Proposal for Basic/Applied Research',
    'DOST FORM 4.A - Detailed R&D Project Proposal'
  ],
  'Non-R&D Project': [
    'DOST FORM 4.B - Detailed Non-R&D Project Proposal'
  ]
};

const GIA_COUNTERPART_DOC = {
  'SUC / HEI / LGU / RDI': 'Letter of Commitment for 15% Counterpart Fund (in cash and/or in kind)',
  'NGO / NPO / PO / Private Entity': 'Proof / Letter of Commitment for 20% Equity (in cash and/or in kind)'
};

const GIA_NGO_LEGAL_DOCS = [
  'SEC / DTI / CDA Registration Certificate',
  "Valid Mayor's / Business Permit",
  'Audited Financial Statements (last 3 years)',
  'Board Resolution authorizing the project and signatory',
  'Sworn Affidavit of Non-Relation to DOST Officials'
];

const GIA_COMMON_DOCS = [
  'DOST FORM 5 - Project Work Plan',
  'DOST FORM 6 - Project Line-Item Budget',
  'DOST FORM 7 - Clearance Form for Project Leaders with Previously Funded Project',
  'Detailed breakdown of the required fund assistance per item of expense',
  'Monthly Cash Program',
  'Gender and Development (GAD) Score Sheet',
  'Curriculum Vitae or Personal Data Sheet of Project Leader and other co-researchers/implementers',
  "Approval from the institution's Ethics Review Board (human subjects) / FPIC / Bureau of Animal Industry (animal subjects)",
  'Clearance from DOST Biosafety Committee (for proposals involving GMOs)',
  'Official Communication / Endorsement from the Head of Institution'
];

// --- SETUP TWO-PHASE REQUIRED DOCUMENTS ---
const SETUP_PHASE1_DOCS = [
  'Letter of Intent (LOI) addressed to the DOST Regional Director',
  'Accomplished DOST TNA Form 1 (Application for Technology Needs Assessment)',
  'DTI / SEC / CDA Certificate of Registration',
  "Valid Mayor's / Business Permit and other LGU/Government Licenses (e.g., BIR)",
  'Financial Statements for the past 3 years (Audited or BIR-filed / In-house)',
  'Valid Government-Issued ID of Owner / Authorized Signatory',
  "Board Resolution / Secretary's Certificate authorizing the application and signatory (for Corporations/Cooperatives)"
];

const SETUP_PHASE2_DOCS = [
  'Accomplished SETUP Form 1 (Project Proposal / Enterprise Profile)',
  'Projected Financial Statements (3 to 5 years)',
  'Three (3) Supplier Quotations / Pro-forma Invoices with Technical Specifications for requested equipment',
  'Sworn Affidavit of Non-Relation to DOST Officials',
  'FDA License to Operate (LTO) / Sanitary Permit / DENR ECC or CNC (if applicable to industry)'
];

// --- CEST REQUIRED DOCUMENTS ---
const CEST_REQUIRED_DOCS = [
  'Letter of Request / Intent addressed to the DOST Regional Director',
  'Detailed CEST Project Proposal (covering Livelihood, Health & Nutrition, Environmental Protection, HRD, and DRRM components)',
  'Community Needs Assessment / Baseline Survey Report',
  'Project Work Plan and Line-Item Budget (LIB)',
  'Sangguniang Bayan / Barangay Resolution or LGU Endorsement',
  'Letter of Commitment for Counterpart / Equity Contribution (LGU / Community / Partner Institution)',
  'SEC / CDA Registration & Board Resolution (if implementing through a Cooperative or Peoples Organization)'
];

// Conditional documents across GIA, SETUP, and CEST that applicants can mark as "N/A"
const CONDITIONAL_DOCS = new Set([
  'DOST FORM 7 - Clearance Form for Project Leaders with Previously Funded Project',
  "Approval from the institution's Ethics Review Board (human subjects) / FPIC / Bureau of Animal Industry (animal subjects)",
  'Clearance from DOST Biosafety Committee (for proposals involving GMOs)',
  "Board Resolution / Secretary's Certificate authorizing the application and signatory (for Corporations/Cooperatives)",
  'FDA License to Operate (LTO) / Sanitary Permit / DENR ECC or CNC (if applicable to industry)',
  'SEC / CDA Registration & Board Resolution (if implementing through a Cooperative or Peoples Organization)'
]);

const PROGRAM_INFO = {
  GIA: {
    summary:
      "Grants-in-Aid (GIA) funds research and development (R&D), technology transfer, and S&T initiatives aligned with DOST priorities to improve productivity and community welfare.",
    whoCanApply: [
      "SUCs, Higher Education Institutions (HEIs), RDIs, and LGUs with relevant capability and institutional endorsement",
      "Filipino private entities, NGOs, NPOs, POs, and DOST-accredited science foundations with proven competence and no prior DOST accountabilities",
      "Projects based in the Philippines for the benefit of Filipinos"
    ],
    whatItProvides: [
      "Project grants supporting R&D, technology transfer, pilot testing, and S&T promotion/linkages (subject to counterpart/equity rules)",
      "Support for equipment/facility upgrading or S&T capacity building as approved in the line-item budget"
    ]
  },
  SETUP: {
    summary:
      "Small Enterprise Technology Upgrading Program (SETUP) helps MSMEs adopt technological innovations to boost productivity, efficiency, and competitiveness. Applications are accepted year-round.",
    whoCanApply: [
      "Wholly Filipino-owned Micro, Small, and Medium Enterprises (MSMEs) operating in the Philippines (typically at least 3 years in operation)",
      "Enterprises in priority sectors: food processing, furniture, gifts/housewares/decors, agriculture/marine/aquaculture, metals & engineering, and ICT",
      "Businesses willing to adopt technological upgrades and provide required local counterpart/repayment commitments"
    ],
    whatItProvides: [
      "On-site Technology Needs Assessment (TNA) and technical consultancy/training from DOST experts",
      "Innovation System Support (ISS) assistance for equipment acquisition, process upgrades, packaging/labeling, and standards compliance"
    ]
  },
  CEST: {
    summary:
      "Community Empowerment thru Science and Technology (CEST) delivers holistic S&T interventions to marginalized, geographically isolated, and disadvantaged communities.",
    whoCanApply: [
      "Local Government Units (LGUs), Barangay Councils, State Universities and Colleges (SUCs), and RDIs partnering with target communities",
      "Registered People's Organizations (POs), Cooperatives, and NGOs operating in economically challenged or disaster-prone areas"
    ],
    whatItProvides: [
      "Community-level S&T packages across 5 entry points: Economic Enterprise/Livelihood, Health & Nutrition, Environmental Protection, Human Resource Development, and DRRM",
      "Deployment of appropriate technologies, community skills training, and technical assistance"
    ]
  }
};

function App() {
  const [session, setSession] = useState(null);

  // Auth Inputs
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [signupEmailInput, setSignupEmailInput] = useState('');
  const [signupPasswordInput, setSignupPasswordInput] = useState('');
  const [businessNameInput, setBusinessNameInput] = useState('');
  const [contactNumberInput, setContactNumberInput] = useState('');
  const [businessAddressInput, setBusinessAddressInput] = useState('');

  // Password Recovery States
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [updatingPassword, setUpdatingPassword] = useState(false);

  // User Profile & Menu States
  const [role, setRole] = useState('applicant');
  const [userProfile, setUserProfile] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [editContactInput, setEditContactInput] = useState('');
  const [editAddressInput, setEditAddressInput] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Navigation States
  const [selectedProgram, setSelectedProgram] = useState(null);
  const [selectedApp, setSelectedApp] = useState(null);
  const [reviewerTab, setReviewerTab] = useState('pending');

  // Application States
  const [appData, setAppData] = useState(null);
  const [giaProjectType, setGiaProjectType] = useState('R&D Project');
  const [giaAgencyType, setGiaAgencyType] = useState('SUC / HEI / LGU / RDI');
  const [uploadedDocs, setUploadedDocs] = useState({});
  const [miscFiles, setMiscFiles] = useState([]);
  const [uploadingDoc, setUploadingDoc] = useState(null);

  // Applicant Reschedule States
  const [showRescheduleForm, setShowRescheduleForm] = useState(false);
  const [proposedDateInput, setProposedDateInput] = useState('');
  const [rescheduleReasonInput, setRescheduleReasonInput] = useState('');

  // GIA Deadline Only (id 1 = GIA; SETUP & CEST have no fixed cutoff)
  const [giaDeadline, setGiaDeadline] = useState(null);
  const [newGiaDeadlineInput, setNewGiaDeadlineInput] = useState('');

  // Reviewer States
  const [allApps, setAllApps] = useState([]);
  const [commentFile, setCommentFile] = useState(null);
  const [commentPreviewUrl, setCommentPreviewUrl] = useState(null);
  const commentInputRef = useRef(null);
  const [siteVisitDateInput, setSiteVisitDateInput] = useState('');
  const [reviewerAltDateInput, setReviewerAltDateInput] = useState('');

  // Exact timestamp comparison for GIA deadline
  const isGiaClosed = giaDeadline ? Date.now() >= giaDeadline.getTime() : false;

  const isRevisionStatus = (st) =>
    st === 'revision' || st === 'phase1_revision' || st === 'phase2_revision';

  const isDraftOrEditableStatus = (st) =>
    st === 'unstarted' ||
    st === 'draft' ||
    st === 'phase2_draft' ||
    isRevisionStatus(st);

  const getRequiredDocs = (program, status = 'draft', projectType = giaProjectType, agencyType = giaAgencyType) => {
    if (program === 'GIA') {
      const specificDocs = GIA_DOCS_BY_PROJECT_TYPE[projectType] || GIA_DOCS_BY_PROJECT_TYPE['R&D Project'];
      const counterpartDoc = GIA_COUNTERPART_DOC[agencyType] || GIA_COUNTERPART_DOC['SUC / HEI / LGU / RDI'];
      const legalDocs = agencyType === 'NGO / NPO / PO / Private Entity' ? GIA_NGO_LEGAL_DOCS : [];
      return [...specificDocs, ...GIA_COMMON_DOCS, counterpartDoc, ...legalDocs];
    }
    if (program === 'SETUP') {
      return (status === 'phase2_draft' || status === 'phase2_revision')
        ? SETUP_PHASE2_DOCS
        : SETUP_PHASE1_DOCS;
    }
    if (program === 'CEST') {
      return CEST_REQUIRED_DOCS;
    }
    return [];
  };

  const getFileNameFromUrl = (url, docType = '') => {
    if (!url || url === 'N/A') return '';
    const fullFileName = decodeURIComponent(url.split('/').pop());
    const prefix = docType ? `${docType.replace(/[^a-zA-Z0-9]/g, '_').slice(0, 35)}_` : '';
    const withoutTimestamp = fullFileName.replace(/^\d+_/, '');
    return prefix && withoutTimestamp.startsWith(prefix)
      ? withoutTimestamp.slice(prefix.length)
      : withoutTimestamp;
  };

  const formatDateTime = (isoStr) => {
    if (!isoStr) return 'N/A';
    return new Date(isoStr).toLocaleString([], {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const notifyReviewers = async (program, statusMessage) => {
    const { data: reviewers } = await supabase
      .from('users')
      .select('email, assigned_program')
      .eq('role', 'reviewer');

    if (!reviewers || reviewers.length === 0) return;

    const targetReviewers = reviewers.filter(r => {
      if (!r.email) return false;
      const assigned = (r.assigned_program || 'ALL').trim().toUpperCase();
      return assigned === 'ALL' || assigned === program.toUpperCase();
    });

    await Promise.all(
      targetReviewers.map(reviewer =>
        emailjs.send(
          EMAILJS_SERVICE_ID,
          EMAILJS_TEMPLATE_ID,
          { status: statusMessage, to_email: reviewer.email },
          EMAILJS_PUBLIC_KEY
        ).catch(err => console.error(`Failed to email reviewer ${reviewer.email}:`, err))
      )
    );
  };

  // --- AUTOMATED TNA VISIT REMINDER CHECKER (DAY BEFORE & HOURS BEFORE) ---
  const checkAndTriggerTnaReminders = async (appsList) => {
    const now = Date.now();
    const oneDayMs = 24 * 60 * 60 * 1000;
    const fourHoursMs = 4 * 60 * 60 * 1000;

    for (const app of appsList) {
      if (
        app.program_type !== 'SETUP' ||
        !app.site_visit_date ||
        (app.status !== 'phase2_draft' && app.status !== 'phase2_revision')
      ) {
        continue;
      }

      const visitMs = new Date(app.site_visit_date).getTime();
      const diffMs = visitMs - now;
      if (diffMs <= 0) continue; // Visit already passed

      const businessName = app.users?.business_name || app.applicant_email;
      const visitFormatted = formatDateTime(app.site_visit_date);
      const address = app.users?.business_address || 'No address listed';

      // 1. Day-before reminder (between 24 hours and 4 hours prior)
      if (diffMs <= oneDayMs && diffMs > fourHoursMs && !app.reminder_24h_sent) {
        await notifyReviewers(
          'SETUP',
          `TNA SITE VISIT REMINDER (TOMORROW / WITHIN 24 HRS): Scheduled visit for ${businessName} on ${visitFormatted} at ${address}.`
        );
        await supabase.from('applications').update({ reminder_24h_sent: true }).eq('id', app.id);
      }

      // 2. Hours-before reminder on the exact day (within 4 hours prior)
      if (diffMs <= fourHoursMs && !app.reminder_3h_sent) {
        const hrsLeft = Math.max(1, Math.round(diffMs / (60 * 60 * 1000)));
        await notifyReviewers(
          'SETUP',
          `URGENT TNA SITE VISIT REMINDER (IN ~${hrsLeft} HR${hrsLeft > 1 ? 'S' : ''}): Visit for ${businessName} TODAY at ${visitFormatted} (${address}).`
        );
        await supabase.from('applications').update({ reminder_3h_sent: true }).eq('id', app.id);
      }
    }
  };

  // Generate downloadable .ics calendar file for reviewers
  const downloadTnaCalendarInvite = (app) => {
    if (!app?.site_visit_date) return;
    const start = new Date(app.site_visit_date);
    const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
    const toIcsDate = (d) => d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    const business = app.users?.business_name || app.applicant_email;
    const location = app.users?.business_address || 'Applicant Site';

    const icsContent = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//DOST Proposal Portal//TNA Site Visit//EN',
      'BEGIN:VEVENT',
      `UID:tna-${app.id}@dost-portal`,
      `DTSTAMP:${toIcsDate(new Date())}`,
      `DTSTART:${toIcsDate(start)}`,
      `DTEND:${toIcsDate(end)}`,
      `SUMMARY:DOST SETUP TNA Site Visit - ${business}`,
      `LOCATION:${location}`,
      `DESCRIPTION:Technology Needs Assessment (TNA) site visit for ${business} (${app.applicant_email}).`,
      'BEGIN:VALARM',
      'TRIGGER:-P1D',
      'ACTION:DISPLAY',
      'DESCRIPTION:TNA Site Visit Tomorrow',
      'END:VALARM',
      'BEGIN:VALARM',
      'TRIGGER:-PT3H',
      'ACTION:DISPLAY',
      'DESCRIPTION:TNA Site Visit in 3 Hours',
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n');

    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `TNA_Visit_${business.replace(/[^a-zA-Z0-9]/g, '_')}.ics`;
    link.click();
    URL.revokeObjectURL(url);
  };

  useEffect(() => {
    fetchGiaDeadline();
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session) fetchUserProfile(session.user.id);
    });
    supabase.auth.onAuthStateChange((event, session) => {
      setSession(session);

      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
        return;
      }

      if (session) {
        fetchUserProfile(session.user.id);
        setEmailInput('');
        setPasswordInput('');
        setSignupEmailInput('');
        setSignupPasswordInput('');
        setBusinessNameInput('');
        setContactNumberInput('');
        setBusinessAddressInput('');
      } else {
        setIsPasswordRecovery(false);
        setUserProfile(null);
        setMenuOpen(false);
        setSelectedProgram(null);
        setSelectedApp(null);
        setAppData(null);
        setUploadedDocs({});
        setMiscFiles([]);
        setSiteVisitDateInput('');
        setReviewerAltDateInput('');
        setShowRescheduleForm(false);
        setProposedDateInput('');
        setRescheduleReasonInput('');
        setEmailInput('');
        setPasswordInput('');
        setSignupEmailInput('');
        setSignupPasswordInput('');
        setBusinessNameInput('');
        setContactNumberInput('');
        setBusinessAddressInput('');
      }
    });
  }, []);

  useEffect(() => {
    if (session && role === 'applicant' && selectedProgram) {
      fetchApplicantProgramData(session.user.id, selectedProgram);
    }
  }, [selectedProgram, session, role]);

  const fetchGiaDeadline = async () => {
    const { data } = await supabase.from('system_settings').select('deadline').eq('id', 1).maybeSingle();
    if (data?.deadline) {
      const parsed = new Date(data.deadline);
      setGiaDeadline(parsed);
      // Pre-fill input in local YYYY-MM-DDTHH:mm format
      const localIso = new Date(parsed.getTime() - parsed.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16);
      setNewGiaDeadlineInput(localIso);
    }
  };

  const fetchUserProfile = async (userId) => {
    const { data: userData } = await supabase.from('users').select('*').eq('id', userId).maybeSingle();
    if (userData) {
      setUserProfile(userData);
      setEditContactInput(userData.contact_number || '');
      setEditAddressInput(userData.business_address || '');
      if (userData.role === 'reviewer') {
        setRole('reviewer');
        fetchAllApps();
      } else {
        setRole('applicant');
      }
    } else {
      setRole('applicant');
    }
  };

  const fetchApplicantProgramData = async (userId, program) => {
    setAppData(null);
    setUploadedDocs({});
    setMiscFiles([]);
    setGiaProjectType('R&D Project');
    setGiaAgencyType('SUC / HEI / LGU / RDI');
    setShowRescheduleForm(false);

    const { data: application, error } = await supabase
      .from('applications')
      .select('*')
      .eq('applicant_id', userId)
      .eq('program_type', program)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      alert("Error loading application: " + error.message);
      return;
    }

    if (application) {
      setAppData(application);
      setUploadedDocs(application.document_urls || {});
      setMiscFiles(Array.isArray(application.misc_files) ? application.misc_files : []);
      if (program === 'GIA') {
        if (application.gia_project_type) setGiaProjectType(application.gia_project_type);
        if (application.gia_agency_type) setGiaAgencyType(application.gia_agency_type);
      }
    }
  };

  const fetchAllApps = async () => {
    const { data } = await supabase
      .from('applications')
      .select('*, users(email, business_name, contact_number, business_address)')
      .in('status', [
        'pending',
        'revision',
        'phase1_revision',
        'phase2_draft',
        'phase2_pending',
        'phase2_revision',
        'accepted',
        'rejected'
      ])
      .order('created_at', { ascending: false });
    if (data) {
      setAllApps(data);
      checkAndTriggerTnaReminders(data);
    }
  };

  // --- AUTHENTICATION ---
  const handleSignUp = async (e) => {
    e.preventDefault();
    if (
      !signupEmailInput.trim() ||
      !signupPasswordInput.trim() ||
      !businessNameInput.trim() ||
      !contactNumberInput.trim() ||
      !businessAddressInput.trim()
    ) {
      return alert("Please fill out Email, Password, Business Name, Contact Number, and Business/Plant Address.");
    }

    const { data, error } = await supabase.auth.signUp({
      email: signupEmailInput.trim(),
      password: signupPasswordInput
    });
    if (error) return alert(error.message);

    if (data.user) {
      const { error: profileError } = await supabase.from('users').upsert([{
        id: data.user.id,
        email: signupEmailInput.trim(),
        role: 'applicant',
        business_name: businessNameInput.trim(),
        contact_number: contactNumberInput.trim(),
        business_address: businessAddressInput.trim()
      }]);
      if (profileError) {
        alert("Account created, but profile failed to save: " + profileError.message);
      } else {
        fetchUserProfile(data.user.id);
      }
    }
  };

  const handleLogin = async () => {
    const { error } = await supabase.auth.signInWithPassword({ email: emailInput, password: passwordInput });
    if (error) alert(error.message);
  };

  const handleForgotPassword = async () => {
    if (!emailInput) return alert("Please type your email address in the Log In box first.");
    const { error } = await supabase.auth.resetPasswordForEmail(emailInput);
    if (error) alert(error.message);
    else alert("Password reset link sent to your email!");
  };

  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    if (newPasswordInput.length < 6) {
      return alert("Password must be at least 6 characters long.");
    }

    setUpdatingPassword(true);
    const { error } = await supabase.auth.updateUser({ password: newPasswordInput });
    setUpdatingPassword(false);

    if (error) {
      return alert("Failed to update password: " + error.message);
    }

    setNewPasswordInput('');
    setIsPasswordRecovery(false);
    alert("Password updated successfully! You can now continue using the portal.");
  };

  // --- PROFILE UPDATE ---
  const handleSaveProfile = async () => {
    if (!session) return;
    setSavingProfile(true);
    const { error } = await supabase
      .from('users')
      .update({
        contact_number: editContactInput,
        business_address: editAddressInput
      })
      .eq('id', session.user.id);

    setSavingProfile(false);
    if (error) {
      alert("Failed to update info: " + error.message);
    } else {
      setUserProfile(prev => ({
        ...prev,
        contact_number: editContactInput,
        business_address: editAddressInput
      }));
      alert("Account information updated!");
    }
  };

  // --- APPLICANT ACTIONS ---
  const getActiveEditableRecord = async () => {
    const { data, error } = await supabase
      .from('applications')
      .select('*')
      .eq('applicant_id', session.user.id)
      .eq('program_type', selectedProgram)
      .in('status', ['draft', 'phase2_draft', 'revision', 'phase1_revision', 'phase2_revision'])
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    return { data, error };
  };

  const saveDraftState = async (
    updatedDocs,
    updatedMisc = miscFiles,
    projectTypeOverride = giaProjectType,
    agencyTypeOverride = giaAgencyType
  ) => {
    const { data: currentDraft, error: fetchError } = await getActiveEditableRecord();
    if (fetchError) {
      alert("Database Read Failed: " + fetchError.message);
      return false;
    }

    if (currentDraft) {
      const { error: updateError } = await supabase
        .from('applications')
        .update({
          document_urls: updatedDocs,
          misc_files: updatedMisc,
          gia_project_type: selectedProgram === 'GIA' ? projectTypeOverride : null,
          gia_agency_type: selectedProgram === 'GIA' ? agencyTypeOverride : null
        })
        .eq('id', currentDraft.id);

      if (updateError) {
        alert("Draft Update Failed: " + updateError.message);
        return false;
      }
      setAppData({
        ...currentDraft,
        document_urls: updatedDocs,
        misc_files: updatedMisc,
        gia_project_type: projectTypeOverride,
        gia_agency_type: agencyTypeOverride
      });
    } else {
      const { data: newApp, error: insertError } = await supabase
        .from('applications')
        .insert([{
          applicant_id: session.user.id,
          program_type: selectedProgram,
          gia_project_type: selectedProgram === 'GIA' ? projectTypeOverride : null,
          gia_agency_type: selectedProgram === 'GIA' ? agencyTypeOverride : null,
          status: 'draft',
          document_urls: updatedDocs,
          misc_files: updatedMisc,
          applicant_email: session.user.email
        }])
        .select()
        .single();

      if (insertError) {
        alert("Draft Save Failed: " + insertError.message);
        return false;
      }
      setAppData(newApp);
    }

    setUploadedDocs(updatedDocs);
    setMiscFiles(updatedMisc);
    return true;
  };

  const handleGiaConfigChange = async (newProjectType, newAgencyType) => {
    setGiaProjectType(newProjectType);
    setGiaAgencyType(newAgencyType);

    const validDocs = new Set(getRequiredDocs('GIA', appData?.status || 'draft', newProjectType, newAgencyType));
    const cleanedDocs = {};
    Object.entries(uploadedDocs).forEach(([docName, val]) => {
      if (validDocs.has(docName)) cleanedDocs[docName] = val;
    });

    setUploadedDocs(cleanedDocs);
    if (appData && isDraftOrEditableStatus(appData.status)) {
      await saveDraftState(cleanedDocs, miscFiles, newProjectType, newAgencyType);
    }
  };

  const handleDocUpload = async (docType, file) => {
    if (!file || !selectedProgram) return;
    setUploadingDoc(docType);

    const cleanFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const docSlug = docType.replace(/[^a-zA-Z0-9]/g, '_').slice(0, 35);
    const filePath = `${session.user.id}/${selectedProgram}/${Date.now()}_${docSlug}_${cleanFileName}`;

    const { error: uploadError } = await supabase.storage.from('documents').upload(filePath, file, {
      upsert: true,
      contentType: file.type || 'application/pdf'
    });
    if (uploadError) {
      setUploadingDoc(null);
      return alert("Storage Upload Failed: " + uploadError.message);
    }

    const { data: urlData } = supabase.storage.from('documents').getPublicUrl(filePath);
    const { data: currentDraft } = await getActiveEditableRecord();
    const freshDocs = currentDraft?.document_urls ? { ...currentDraft.document_urls } : { ...uploadedDocs };
    const freshMisc = Array.isArray(currentDraft?.misc_files) ? currentDraft.misc_files : miscFiles;
    freshDocs[docType] = urlData.publicUrl;

    await saveDraftState(freshDocs, freshMisc);
    setUploadingDoc(null);
  };

  const handleMiscUpload = async (file) => {
    if (!file || !selectedProgram) return;
    setUploadingDoc('MISC_UPLOAD');

    const cleanFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const filePath = `${session.user.id}/${selectedProgram}/misc_${Date.now()}_${cleanFileName}`;

    const { error: uploadError } = await supabase.storage.from('documents').upload(filePath, file, {
      upsert: true,
      contentType: file.type || 'application/pdf'
    });
    if (uploadError) {
      setUploadingDoc(null);
      return alert("Miscellaneous File Upload Failed: " + uploadError.message);
    }

    const { data: urlData } = supabase.storage.from('documents').getPublicUrl(filePath);
    const { data: currentDraft } = await getActiveEditableRecord();
    const freshDocs = currentDraft?.document_urls ? { ...currentDraft.document_urls } : { ...uploadedDocs };
    const freshMisc = Array.isArray(currentDraft?.misc_files) ? [...currentDraft.misc_files] : [...miscFiles];

    freshMisc.push({ name: file.name, url: urlData.publicUrl });
    await saveDraftState(freshDocs, freshMisc);
    setUploadingDoc(null);
  };

  const handleMiscDelete = async (indexToRemove) => {
    const { data: currentDraft } = await getActiveEditableRecord();
    const freshDocs = currentDraft?.document_urls ? { ...currentDraft.document_urls } : { ...uploadedDocs };
    const freshMisc = (Array.isArray(currentDraft?.misc_files) ? currentDraft.misc_files : miscFiles)
      .filter((_, idx) => idx !== indexToRemove);

    if (currentDraft) {
      await saveDraftState(freshDocs, freshMisc);
    } else {
      setMiscFiles(freshMisc);
    }
  };

  const handleToggleNA = async (docType, isChecked) => {
    const { data: currentDraft } = await getActiveEditableRecord();
    const freshDocs = currentDraft?.document_urls ? { ...currentDraft.document_urls } : { ...uploadedDocs };
    const freshMisc = Array.isArray(currentDraft?.misc_files) ? currentDraft.misc_files : miscFiles;

    if (isChecked) {
      freshDocs[docType] = 'N/A';
    } else {
      delete freshDocs[docType];
    }
    await saveDraftState(freshDocs, freshMisc);
  };

  const handleDocDelete = async (docType) => {
    const { data: currentDraft } = await getActiveEditableRecord();
    const freshDocs = currentDraft?.document_urls ? { ...currentDraft.document_urls } : { ...uploadedDocs };
    const freshMisc = Array.isArray(currentDraft?.misc_files) ? currentDraft.misc_files : miscFiles;
    delete freshDocs[docType];

    if (currentDraft) {
      await saveDraftState(freshDocs, freshMisc);
    } else {
      setUploadedDocs(freshDocs);
    }
  };

  const handleFinalSubmit = async () => {
    if (!appData || !isDraftOrEditableStatus(appData.status) || appData.status === 'unstarted') {
      return alert("No active draft found to submit.");
    }

    // Enforce 45-day hard compliance cutoff if resubmitting a revision
    if (isRevisionStatus(appData.status) && appData.compliance_45d_deadline) {
      if (Date.now() > new Date(appData.compliance_45d_deadline).getTime()) {
        return alert("The 45-day final compliance period has expired. You can no longer submit revisions for this application.");
      }
    }

    const isPhase2Submit = appData.status === 'phase2_draft' || appData.status === 'phase2_revision';
    const nextStatus = isPhase2Submit ? 'phase2_pending' : 'pending';
    const wasRevision = isRevisionStatus(appData.status);

    const { error } = await supabase.from('applications').update({ status: nextStatus }).eq('id', appData.id);
    if (error) return alert("Submission failed: " + error.message);

    setAppData({ ...appData, status: nextStatus });

    const businessName = userProfile?.business_name || session.user.email;
    const phaseLabel = selectedProgram === 'SETUP'
      ? (isPhase2Submit ? 'SETUP (Phase 2 - Post-Site Visit)' : 'SETUP (Phase 1 - Pre-Site Visit)')
      : selectedProgram;

    await notifyReviewers(
      selectedProgram,
      `${wasRevision ? 'REVISED ' : 'NEW '}${phaseLabel} SUBMISSION from ${businessName} (Pending Review)`
    );

    alert(`${selectedProgram} application submitted for review!`);
  };

  const handleSubmitAgain = async () => {
    if (selectedProgram === 'GIA' && isGiaClosed) {
      return alert("The GIA deadline has passed. You can no longer submit a new GIA application.");
    }

    const { data: newApp, error } = await supabase
      .from('applications')
      .insert([{
        applicant_id: session.user.id,
        program_type: selectedProgram,
        gia_project_type: selectedProgram === 'GIA' ? 'R&D Project' : null,
        gia_agency_type: selectedProgram === 'GIA' ? 'SUC / HEI / LGU / RDI' : null,
        status: 'draft',
        document_urls: {},
        misc_files: [],
        applicant_email: session.user.email
      }])
      .select()
      .single();

    if (error) return alert("Could not start new application: " + error.message);

    setAppData(newApp);
    setUploadedDocs({});
    setMiscFiles([]);
    setGiaProjectType('R&D Project');
    setGiaAgencyType('SUC / HEI / LGU / RDI');
  };

  // --- APPLICANT SITE VISIT CONFIRMATION / RESCHEDULE ---
  const handleConfirmSiteVisit = async () => {
    if (!appData) return;
    const { error } = await supabase
      .from('applications')
      .update({
        site_visit_status: 'confirmed',
        reminder_24h_sent: false,
        reminder_3h_sent: false
      })
      .eq('id', appData.id);

    if (error) return alert("Failed to confirm site visit: " + error.message);

    setAppData({ ...appData, site_visit_status: 'confirmed' });
    setShowRescheduleForm(false);

    const businessName = userProfile?.business_name || session.user.email;
    const visitStr = appData.site_visit_date ? formatDateTime(appData.site_visit_date) : 'scheduled date';
    await notifyReviewers(
      'SETUP',
      `SITE VISIT CONFIRMED: ${businessName} confirmed their TNA site visit for ${visitStr}.`
    );

    alert("Site visit schedule confirmed! Reviewers have been notified.");
  };

  const handleRequestReschedule = async () => {
    if (!proposedDateInput) return alert("Please select your preferred new date and time.");
    const isoDate = new Date(proposedDateInput).toISOString();

    const { error } = await supabase
      .from('applications')
      .update({
        site_visit_status: 'reschedule_requested',
        proposed_site_visit_date: isoDate,
        reschedule_reason: rescheduleReasonInput || 'No reason provided'
      })
      .eq('id', appData.id);

    if (error) return alert("Failed to request reschedule: " + error.message);

    setAppData({
      ...appData,
      site_visit_status: 'reschedule_requested',
      proposed_site_visit_date: isoDate,
      reschedule_reason: rescheduleReasonInput || 'No reason provided'
    });
    setShowRescheduleForm(false);
    setProposedDateInput('');
    setRescheduleReasonInput('');

    const businessName = userProfile?.business_name || session.user.email;
    await notifyReviewers(
      'SETUP',
      `SITE VISIT RESCHEDULE REQUEST from ${businessName} — Proposed: ${formatDateTime(isoDate)} (Reason: ${rescheduleReasonInput || 'None'})`
    );

    alert("Reschedule request sent! DOST reviewers will review and confirm the new date.");
  };

  // --- REVIEWER ACTIONS ---
  const handleUpdateGiaDeadline = async () => {
    if (!newGiaDeadlineInput) return alert("Please select a date and time first.");
    const parsedLocal = new Date(newGiaDeadlineInput);
    if (Number.isNaN(parsedLocal.getTime())) {
      return alert("Invalid date/time selected.");
    }

    // Store as ISO UTC string so exact local time is preserved in Supabase timestamptz
    const isoDeadline = parsedLocal.toISOString();
    const { error } = await supabase.from('system_settings').upsert({ id: 1, deadline: isoDeadline });
    if (error) return alert("Failed to update GIA deadline: " + error.message);

    setGiaDeadline(parsedLocal);
    alert(`GIA deadline updated to ${formatDateTime(isoDeadline)}!`);
  };

  const handleSelectCommentFile = (file) => {
    if (commentPreviewUrl) {
      URL.revokeObjectURL(commentPreviewUrl);
    }
    if (file) {
      setCommentFile(file);
      setCommentPreviewUrl(URL.createObjectURL(file));
    } else {
      setCommentFile(null);
      setCommentPreviewUrl(null);
    }
  };

  const handleRemoveCommentFile = () => {
    if (commentPreviewUrl) {
      URL.revokeObjectURL(commentPreviewUrl);
    }
    setCommentFile(null);
    setCommentPreviewUrl(null);
    if (commentInputRef.current) {
      commentInputRef.current.value = '';
    }
  };

  const handleReviewerUpdateSiteVisit = async (app, newIsoDate) => {
    if (!newIsoDate) return alert("Please select a valid date and time.");
    const { error } = await supabase
      .from('applications')
      .update({
        site_visit_date: newIsoDate,
        site_visit_status: 'confirmed',
        proposed_site_visit_date: null,
        reschedule_reason: null,
        reminder_24h_sent: false,
        reminder_3h_sent: false
      })
      .eq('id', app.id);

    if (error) return alert("Failed to update site visit date: " + error.message);

    const formattedVisit = formatDateTime(newIsoDate);
    emailjs.send(
      EMAILJS_SERVICE_ID,
      EMAILJS_TEMPLATE_ID,
      {
        status: `SETUP SITE VISIT RESCHEDULED & CONFIRMED - Your new TNA site visit is set for ${formattedVisit}.`,
        to_email: app.applicant_email
      },
      EMAILJS_PUBLIC_KEY
    ).catch(err => console.error("EmailJS error:", err));

    setSelectedApp({
      ...app,
      site_visit_date: newIsoDate,
      site_visit_status: 'confirmed',
      proposed_site_visit_date: null,
      reschedule_reason: null,
      reminder_24h_sent: false,
      reminder_3h_sent: false
    });
    setReviewerAltDateInput('');
    fetchAllApps();
    alert(`Site visit updated to ${formattedVisit} and applicant notified!`);
  };

  const handleDecision = async (app, decision) => {
    const isApprovingSetupPhase1 = app.program_type === 'SETUP' && decision === 'phase2_draft';
    const isReturningForRevision = isRevisionStatus(decision);

    if (isApprovingSetupPhase1 && !siteVisitDateInput) {
      return alert("STOP: You must set a Site Visit date and time before approving Phase 1.");
    }
    if (!commentFile) {
      return alert("STOP: You must upload a reviewer comment PDF before deciding.");
    }

    setUploadingDoc('feedback');

    const cleanFileName = commentFile.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const phaseTag = app.program_type === 'SETUP'
      ? (app.status === 'phase2_pending' ? 'phase2' : 'phase1')
      : app.program_type.toLowerCase();
    const filePath = `reviews/${app.id}/${phaseTag}_${Date.now()}_${cleanFileName}`;

    const { error: uploadError } = await supabase.storage.from('documents').upload(filePath, commentFile, {
      upsert: true,
      contentType: commentFile.type || 'application/pdf'
    });
    if (uploadError) {
      setUploadingDoc(null);
      return alert("Feedback upload failed: " + uploadError.message);
    }

    const { data: urlData } = supabase.storage.from('documents').getPublicUrl(filePath);

    const updatePayload = { status: decision };

    // Calculate 20-day standard compliance period and 45-day final compliance deadline
    if (isReturningForRevision) {
      const now = new Date();
      const day20 = new Date(now.getTime() + 20 * 24 * 60 * 60 * 1000);
      const day45 = new Date(now.getTime() + 45 * 24 * 60 * 60 * 1000);
      updatePayload.compliance_start_date = now.toISOString();
      updatePayload.compliance_20d_deadline = day20.toISOString();
      updatePayload.compliance_45d_deadline = day45.toISOString();
    }

    if (app.program_type === 'SETUP') {
      if (app.status === 'phase2_pending') {
        updatePayload.phase2_comments_url = urlData.publicUrl;
      } else {
        updatePayload.phase1_comments_url = urlData.publicUrl;
      }
      if (isApprovingSetupPhase1) {
        updatePayload.site_visit_date = new Date(siteVisitDateInput).toISOString();
        updatePayload.site_visit_status = 'pending_confirmation';
        updatePayload.reminder_24h_sent = false;
        updatePayload.reminder_3h_sent = false;
      }
    } else {
      updatePayload.reviewer_comments_url = urlData.publicUrl;
    }

    const { error: updateError } = await supabase.from('applications').update(updatePayload).eq('id', app.id);
    if (updateError) {
      setUploadingDoc(null);
      return alert("Database update failed: " + updateError.message);
    }

    let emailStatusText = `${app.program_type} - ${decision.toUpperCase()}`;
    if (isApprovingSetupPhase1) {
      const formattedVisit = formatDateTime(new Date(siteVisitDateInput).toISOString());
      emailStatusText = `SETUP PHASE 1 ACCEPTED - Your Technology Needs Assessment (TNA) site visit is proposed for ${formattedVisit}. Please log in to your portal to confirm this schedule (or request a reschedule) and upload your Phase 2 documents.`;
    } else if (isReturningForRevision) {
      const d20Str = formatDateTime(updatePayload.compliance_20d_deadline);
      const d45Str = formatDateTime(updatePayload.compliance_45d_deadline);
      emailStatusText = `${app.program_type} APPLICATION RETURNED FOR REVISION - Please log in to download the reviewer evaluation PDF and comply within the 20-day compliance period (by ${d20Str}). The final maximum compliance deadline is Day 45 (${d45Str}).`;
    } else if (app.program_type === 'SETUP' && decision === 'accepted') {
      emailStatusText = "SETUP FINAL APPLICATION ACCEPTED - Congratulations! Please log in to your portal to download the Phase 2 reviewer feedback PDF and next steps.";
    } else if (decision === 'rejected') {
      emailStatusText = `${app.program_type} APPLICATION REJECTED - Please log in to your portal to download the reviewer feedback PDF. You may revise and submit a new application.`;
    }

    emailjs.send(
      EMAILJS_SERVICE_ID,
      EMAILJS_TEMPLATE_ID,
      { status: emailStatusText, to_email: app.applicant_email },
      EMAILJS_PUBLIC_KEY
    ).then(() => {
      setUploadingDoc(null);
      handleRemoveCommentFile();
      setSiteVisitDateInput('');
      alert("Decision saved and applicant notified via email!");
      setSelectedApp(null);
      fetchAllApps();
    }).catch((err) => {
      setUploadingDoc(null);
      handleRemoveCommentFile();
      setSiteVisitDateInput('');
      alert("Decision saved, but EmailJS failed: " + JSON.stringify(err));
      setSelectedApp(null);
      fetchAllApps();
    });
  };

  // --- REUSABLE COMPLIANCE PERIOD BANNER ---
  const renderComplianceBanner = (app) => {
    if (!app?.compliance_20d_deadline || !app?.compliance_45d_deadline) return null;
    if (!isRevisionStatus(app.status)) return null;

    const nowMs = Date.now();
    const d20Ms = new Date(app.compliance_20d_deadline).getTime();
    const d45Ms = new Date(app.compliance_45d_deadline).getTime();
    const isExpired = nowMs > d45Ms;
    const isPastInitial20 = nowMs > d20Ms && !isExpired;

    const daysLeft45 = Math.max(0, Math.ceil((d45Ms - nowMs) / (1000 * 60 * 60 * 24)));
    const daysLeft20 = Math.max(0, Math.ceil((d20Ms - nowMs) / (1000 * 60 * 60 * 24)));

    return (
      <div className={`status-banner ${isExpired ? 'status-closed' : 'status-warning'}`} style={{ marginTop: '14px' }}>
        <h4 style={{ marginTop: 0, marginBottom: '6px' }}>
          {isExpired
            ? '⛔ 45-Day Final Compliance Period Expired'
            : '⚠ Returned for Revision — Compliance Schedule'}
        </h4>
        <div style={{ fontSize: '13.5px' }}>
          <div>
            <strong>Standard Compliance Period (20 Days):</strong> {formatDateTime(app.compliance_20d_deadline)}{' '}
            {!isExpired && (
              <span>
                ({isPastInitial20 ? 'Initial 20-day window elapsed — now in final grace extension' : `${daysLeft20} day(s) remaining`})
              </span>
            )}
          </div>
          <div style={{ marginTop: '4px' }}>
            <strong>Maximum Final Compliance Deadline (Day 45):</strong> {formatDateTime(app.compliance_45d_deadline)}{' '}
            {!isExpired && <span>({daysLeft45} day(s) left before hard cutoff)</span>}
          </div>
        </div>
      </div>
    );
  };

  // --- REUSABLE FEEDBACK PDF BLOCK ---
  const renderFeedbackLinks = (app) => {
    const hasPhase1 = Boolean(app?.phase1_comments_url);
    const hasPhase2 = Boolean(app?.phase2_comments_url);
    const hasLegacyOrGia = Boolean(app?.reviewer_comments_url);

    if (!hasPhase1 && !hasPhase2 && !hasLegacyOrGia) return null;

    return (
      <div className="status-banner status-warning" style={{ marginTop: "16px" }}>
        <h4 style={{ marginTop: 0, marginBottom: "8px" }}>Reviewer Feedback & Evaluation Notes</h4>
        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          {hasPhase1 && (
            <a href={app.phase1_comments_url} target="_blank" rel="noreferrer" className="doc-link">
              📥 Download Phase 1 Evaluation / Instructions (PDF)
            </a>
          )}
          {hasPhase2 && (
            <a href={app.phase2_comments_url} target="_blank" rel="noreferrer" className="doc-link">
              📥 Download Phase 2 Final Evaluation Feedback (PDF)
            </a>
          )}
          {hasLegacyOrGia && (
            <a href={app.reviewer_comments_url} target="_blank" rel="noreferrer" className="doc-link">
              📥 Download Reviewer Evaluation / Revision Notes (PDF)
            </a>
          )}
        </div>
      </div>
    );
  };

  // --- REUSABLE PROGRAM DETAILS BLOCK ---
  const renderProgramDetails = (programKey) => {
    const info = PROGRAM_INFO[programKey];
    if (!info) return null;

    return (
      <div style={{ fontSize: "13.5px", lineHeight: 1.5, color: "#334155" }}>
        <p style={{ marginTop: 0, marginBottom: "12px", color: "#475569" }}>{info.summary}</p>

        <div style={{ marginBottom: "10px" }}>
          <strong style={{ color: "#0f172a" }}>Who can apply:</strong>
          <ul style={{ margin: "6px 0 0 0", paddingLeft: "18px" }}>
            {info.whoCanApply.map((item) => (
              <li key={item} style={{ marginBottom: "4px" }}>{item}</li>
            ))}
          </ul>
        </div>

        <div>
          <strong style={{ color: "#0f172a" }}>What it provides:</strong>
          <ul style={{ margin: "6px 0 0 0", paddingLeft: "18px" }}>
            {info.whatItProvides.map((item) => (
              <li key={item} style={{ marginBottom: "4px" }}>{item}</li>
            ))}
          </ul>
        </div>
      </div>
    );
  };

  // --- REUSABLE APPLICANT HEADER WITH HAMBURGER MENU (☰) ---
  const renderApplicantHeader = (showBackButton = false) => {
    const displayName = userProfile?.business_name || session?.user?.email;
    return (
      <div className="header-bar">
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          {showBackButton && (
            <button onClick={() => setSelectedProgram(null)} className="btn btn-secondary">
              ← Back
            </button>
          )}
          <span className="header-title">{displayName}</span>
        </div>

        <div>
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="btn btn-secondary"
            style={{ fontSize: "18px", padding: "6px 12px" }}
            title="Account Menu"
          >
            ☰
          </button>

          {menuOpen && (
            <div className="menu-dropdown">
              <h4 style={{ marginTop: 0, marginBottom: "12px" }}>Account Information</h4>

              <label style={{ fontSize: "12px", fontWeight: 600 }}>Business / Organization Name (Locked)</label>
              <input type="text" value={userProfile?.business_name || ""} disabled className="input-field" />

              <label style={{ fontSize: "12px", fontWeight: 600 }}>Email</label>
              <input type="text" value={session?.user?.email || ""} disabled className="input-field" />

              <label style={{ fontSize: "12px", fontWeight: 600 }}>Contact Number</label>
              <input
                type="text"
                value={editContactInput}
                onChange={(e) => setEditContactInput(e.target.value)}
                className="input-field"
              />

              <label style={{ fontSize: "12px", fontWeight: 600 }}>Business / Plant Address</label>
              <textarea
                rows={2}
                value={editAddressInput}
                onChange={(e) => setEditAddressInput(e.target.value)}
                placeholder="Street, Barangay, City/Municipality"
                className="input-field"
              />

              <button onClick={handleSaveProfile} disabled={savingProfile} className="btn btn-primary btn-full" style={{ marginBottom: "10px" }}>
                {savingProfile ? "Saving..." : "Save Account Info"}
              </button>

              <button onClick={() => supabase.auth.signOut()} className="btn btn-danger btn-full">
                Log Out
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  // ==========================================
  // PASSWORD RECOVERY VIEW
  // ==========================================
  if (isPasswordRecovery) {
    return (
      <div className="container">
        <div className="card card-gia" style={{ maxWidth: "460px", margin: "40px auto" }}>
          <h2 style={{ marginTop: 0 }}>Set New Password</h2>
          <p style={{ color: "#475569", fontSize: "14px" }}>
            Enter your new password below to finish recovering your account.
          </p>
          <form onSubmit={handleUpdatePassword}>
            <input
              type="password"
              placeholder="New Password (min. 6 characters) *"
              value={newPasswordInput}
              onChange={(e) => setNewPasswordInput(e.target.value)}
              required
              className="input-field"
            />
            <button type="submit" disabled={updatingPassword} className="btn btn-primary btn-full">
              {updatingPassword ? "Updating Password..." : "Update Password"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ==========================================
  // PAGE 1: HOMEPAGE (LOGIN + SERVICE INFO)
  // ==========================================
  if (!session) {
    return (
      <div className="container">
        <div className="row" style={{ marginBottom: "20px" }}>
          <div className={`col status-banner ${isGiaClosed ? "status-closed" : "status-open"}`} style={{ textAlign: "center", marginBottom: 0 }}>
            <strong>GIA: {isGiaClosed ? "CLOSED" : "OPEN"}</strong>
            <div style={{ fontSize: "13px", marginTop: "4px" }}>
              Deadline: {giaDeadline ? formatDateTime(giaDeadline.toISOString()) : "Loading..."}
            </div>
          </div>

          <div className="col status-banner status-open" style={{ textAlign: "center", marginBottom: 0 }}>
            <strong>SETUP: OPEN YEAR-ROUND</strong>
            <div style={{ fontSize: "13px", marginTop: "4px" }}>
              2-Phase MSME Upgrading (No Deadline)
            </div>
          </div>

          <div className="col status-banner status-open" style={{ textAlign: "center", marginBottom: 0 }}>
            <strong>CEST: OPEN YEAR-ROUND</strong>
            <div style={{ fontSize: "13px", marginTop: "4px" }}>
              Community Empowerment Grants
            </div>
          </div>
        </div>

        <div className="row">
          <div className="col">
            <h1 style={{ marginTop: 0, color: "#0038A8" }}>DOST Proposal Portal</h1>
            <p style={{ color: "#475569", marginBottom: "20px" }}>
              Log in or create an applicant account to submit proposals for GIA, SETUP, or CEST.
            </p>

            <div className="card card-gia">
              <h3 style={{ marginTop: 0 }}>1. GIA (Grants-in-Aid)</h3>
              {renderProgramDetails('GIA')}
            </div>

            <div className="card card-setup">
              <h3 style={{ marginTop: 0 }}>2. SETUP</h3>
              {renderProgramDetails('SETUP')}
            </div>

            <div className="card card-cest">
              <h3 style={{ marginTop: 0 }}>3. CEST</h3>
              {renderProgramDetails('CEST')}
            </div>
          </div>

          <div className="col">
            <div className="card">
              <h3 style={{ marginTop: 0 }}>Log In</h3>
              <input type="email" placeholder="Email" value={emailInput} onChange={e => setEmailInput(e.target.value)} className="input-field" />
              <input type="password" placeholder="Password" value={passwordInput} onChange={e => setPasswordInput(e.target.value)} className="input-field" />
              <button onClick={handleLogin} className="btn btn-primary btn-full" style={{ marginBottom: "8px" }}>Log In</button>
              <button onClick={handleForgotPassword} className="btn btn-secondary btn-full">Forgot Password?</button>
            </div>

            <form onSubmit={handleSignUp} className="card">
              <h3 style={{ marginTop: 0 }}>Create Applicant Account</h3>
              <input
                type="email"
                placeholder="Email Address *"
                value={signupEmailInput}
                onChange={e => setSignupEmailInput(e.target.value)}
                required
                className="input-field"
              />
              <input
                type="password"
                placeholder="Password (min. 6 characters) *"
                value={signupPasswordInput}
                onChange={e => setSignupPasswordInput(e.target.value)}
                required
                className="input-field"
              />
              <input
                type="text"
                placeholder="Business / Organization / LGU Name *"
                value={businessNameInput}
                onChange={e => setBusinessNameInput(e.target.value)}
                required
                className="input-field"
              />
              <p style={{ fontSize: "12px", color: "#dc2626", marginTop: "-6px", marginBottom: "12px", fontWeight: 600 }}>
                * Name cannot be edited after creating the account.
              </p>
              <input
                type="text"
                placeholder="Contact Number *"
                value={contactNumberInput}
                onChange={e => setContactNumberInput(e.target.value)}
                required
                className="input-field"
              />
              <input
                type="text"
                placeholder="Business / Plant / Office Address *"
                value={businessAddressInput}
                onChange={e => setBusinessAddressInput(e.target.value)}
                required
                className="input-field"
              />
              <button type="submit" className="btn btn-setup btn-full">Create Account</button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // ==========================================
  // APPLICANT VIEWS
  // ==========================================
  if (role === 'applicant') {
    if (!selectedProgram) {
      return (
        <div className="container">
          {renderApplicantHeader(false)}
          <h2 style={{ marginTop: 0 }}>Select a Service to Apply</h2>

          <div className="row">
            <div className="col card card-gia">
              <div className={`status-banner ${isGiaClosed ? "status-closed" : "status-open"}`}>
                <strong>Status: {isGiaClosed ? "CLOSED" : "OPEN"}</strong><br />
                Deadline: {giaDeadline ? formatDateTime(giaDeadline.toISOString()) : 'Loading...'}
              </div>
              <h2 style={{ marginTop: 0 }}>GIA</h2>
              {renderProgramDetails('GIA')}
              <button onClick={() => setSelectedProgram('GIA')} className="btn btn-primary btn-full" style={{ marginTop: "14px" }}>
                Open GIA Portal
              </button>
            </div>

            <div className="col card card-setup">
              <div className="status-banner status-open">
                <strong>Status: OPEN YEAR-ROUND</strong><br />
                2-Phase Process (Pre-Site Visit → Post-Site Visit)
              </div>
              <h2 style={{ marginTop: 0 }}>SETUP</h2>
              {renderProgramDetails('SETUP')}
              <button onClick={() => setSelectedProgram('SETUP')} className="btn btn-setup btn-full" style={{ marginTop: "14px" }}>
                Open SETUP Portal
              </button>
            </div>

            <div className="col card card-cest">
              <div className="status-banner status-open">
                <strong>Status: OPEN YEAR-ROUND</strong><br />
                Community S&T Intervention Grant
              </div>
              <h2 style={{ marginTop: 0 }}>CEST</h2>
              {renderProgramDetails('CEST')}
              <button onClick={() => setSelectedProgram('CEST')} className="btn btn-cest btn-full" style={{ marginTop: "14px" }}>
                Open CEST Portal
              </button>
            </div>
          </div>
        </div>
      );
    }

    const status = appData?.status || 'unstarted';
    const requiredDocs = getRequiredDocs(selectedProgram, status, giaProjectType, giaAgencyType);
    const allDocsUploaded = requiredDocs.every(doc => Boolean(uploadedDocs[doc]));
    const isBlockedByDeadline = selectedProgram === 'GIA' && isGiaClosed && (status === 'unstarted' || status === 'draft');
    const isComplianceExpired =
      isRevisionStatus(status) &&
      appData?.compliance_45d_deadline &&
      Date.now() > new Date(appData.compliance_45d_deadline).getTime();

    const isUploadingPhase = !isBlockedByDeadline && !isComplianceExpired && isDraftOrEditableStatus(status);
    const cardAccentClass =
      selectedProgram === 'SETUP' ? 'card-setup' : selectedProgram === 'CEST' ? 'card-cest' : 'card-gia';
    const submitBtnClass =
      selectedProgram === 'SETUP' ? 'btn-setup' : selectedProgram === 'CEST' ? 'btn-cest' : 'btn-primary';

    return (
      <div className="container">
        {renderApplicantHeader(true)}
        <h2 style={{ marginTop: 0 }}>{selectedProgram} Application Portal</h2>

        {selectedProgram === 'GIA' && (
          <div className={`status-banner ${isGiaClosed ? "status-closed" : "status-open"}`}>
            <strong>GIA Status: {isGiaClosed ? "CLOSED FOR NEW SUBMISSIONS" : "OPEN"}</strong> | Deadline: {giaDeadline ? formatDateTime(giaDeadline.toISOString()) : 'Loading...'}
          </div>
        )}
        {selectedProgram === 'SETUP' && (
          <div className="status-banner status-open">
            <strong>SETUP Status: OPEN YEAR-ROUND</strong> | {status === 'phase2_draft' || status === 'phase2_pending' || status === 'phase2_revision' ? 'Phase 2: Post-Site Visit Proposal' : 'Phase 1: Pre-Site Visit Screening'}
          </div>
        )}
        {selectedProgram === 'CEST' && (
          <div className="status-banner status-open">
            <strong>CEST Status: OPEN YEAR-ROUND</strong> | Community Empowerment thru Science & Technology
          </div>
        )}

        {isBlockedByDeadline && (
          <div className="status-banner status-closed">
            <h3 style={{ marginTop: 0 }}>Application Closed</h3>
            <p style={{ marginBottom: 0 }}>The GIA deadline has passed. You can no longer submit a new GIA application.</p>
          </div>
        )}

        {/* Compliance Period Banner & Feedback when Returned for Revision */}
        {isRevisionStatus(status) && (
          <div className={`card ${cardAccentClass}`}>
            <h3 style={{ marginTop: 0, color: "#b45309" }}>⚠ Application Returned for Revision</h3>
            <p style={{ margin: "0 0 8px 0", fontSize: "14px", color: "#475569" }}>
              Please review the evaluator's comments below, update the necessary PDFs, and re-submit before the compliance deadline.
            </p>
            {renderComplianceBanner(appData)}
            {renderFeedbackLinks(appData)}
            {isComplianceExpired && (
              <div style={{ marginTop: "14px" }}>
                <button
                  onClick={handleSubmitAgain}
                  disabled={selectedProgram === 'GIA' && isGiaClosed}
                  className="btn btn-primary"
                >
                  Start a Fresh {selectedProgram} Application
                </button>
              </div>
            )}
          </div>
        )}

        {/* Phase 2 Approved Banner with Two-Way Site Visit Confirmation / Reschedule */}
        {selectedProgram === 'SETUP' && (status === 'phase2_draft' || status === 'phase2_revision') && (
          <div className="card card-setup">
            <h3 style={{ marginTop: 0, color: "#0f766e" }}>✓ Phase 1 Approved — Technology Needs Assessment (TNA) Site Visit</h3>

            {appData?.site_visit_date && (
              <div className="doc-row">
                <div style={{ marginBottom: "6px" }}>
                  <strong>📅 Scheduled TNA Site Visit:</strong> {formatDateTime(appData.site_visit_date)}
                </div>
                <div style={{ fontSize: "13px", color: "#475569", marginBottom: "12px" }}>
                  <strong>Site Location:</strong> {userProfile?.business_address || "Not set (update in ☰ menu)"}
                </div>

                {appData.site_visit_status === 'confirmed' && (
                  <span className="badge badge-setup">✓ Schedule Confirmed</span>
                )}

                {appData.site_visit_status === 'reschedule_requested' && (
                  <div className="status-banner status-warning" style={{ marginBottom: 0 }}>
                    <strong>⏳ Reschedule Requested:</strong> Waiting for DOST reviewer to confirm your proposed date ({appData.proposed_site_visit_date ? formatDateTime(appData.proposed_site_visit_date) : ''}).
                  </div>
                )}

                {(!appData.site_visit_status || appData.site_visit_status === 'pending_confirmation') && (
                  <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                    <button onClick={handleConfirmSiteVisit} className="btn btn-setup">✓ Confirm Schedule</button>
                    <button onClick={() => setShowRescheduleForm(!showRescheduleForm)} className="btn btn-secondary">Request Reschedule</button>
                  </div>
                )}

                {showRescheduleForm && (
                  <div className="card" style={{ marginTop: "14px", marginBottom: 0 }}>
                    <label style={{ display: "block", fontWeight: 600, fontSize: "13px", marginBottom: "6px" }}>
                      Preferred New Date & Time (Mon–Fri, 8:00 AM–5:00 PM):
                    </label>
                    <input
                      type="datetime-local"
                      value={proposedDateInput}
                      onChange={(e) => setProposedDateInput(e.target.value)}
                      className="input-field"
                    />
                    <input
                      type="text"
                      placeholder="Brief reason for rescheduling (optional)"
                      value={rescheduleReasonInput}
                      onChange={(e) => setRescheduleReasonInput(e.target.value)}
                      className="input-field"
                    />
                    <div style={{ display: "flex", gap: "10px" }}>
                      <button onClick={handleRequestReschedule} className="btn btn-primary">Submit Request</button>
                      <button onClick={() => setShowRescheduleForm(false)} className="btn btn-secondary">Cancel</button>
                    </div>
                  </div>
                )}
              </div>
            )}

            <p style={{ marginBottom: 0, fontSize: "14px", color: "#475569" }}>
              After your TNA site visit, upload the required <strong>Phase 2 documents</strong> below to complete your SETUP application.
            </p>
            {status === 'phase2_draft' && renderFeedbackLinks(appData)}
          </div>
        )}

        {/* Upload Checklist */}
        {isUploadingPhase && (
          <div className="card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", flexWrap: "wrap", gap: "8px" }}>
              <h3 style={{ margin: 0 }}>
                {selectedProgram === 'SETUP'
                  ? ((status === 'phase2_draft' || status === 'phase2_revision')
                      ? 'Phase 2: Required Post-Site Visit Documents'
                      : 'Phase 1: Required Pre-Site Visit Documents')
                  : `Required ${selectedProgram} Documents`}
              </h3>
              {isRevisionStatus(status) ? (
                <span className="badge" style={{ backgroundColor: "#f59e0b", color: "#ffffff" }}>Revision Mode</span>
              ) : (status === 'draft' || status === 'phase2_draft') && (
                <span className="badge badge-setup">✓ Saved as Draft</span>
              )}
            </div>

            {selectedProgram === 'GIA' && (
              <div className="row status-banner status-info" style={{ marginBottom: "20px" }}>
                <div className="col" style={{ minWidth: "220px" }}>
                  <label style={{ display: "block", fontWeight: 600, marginBottom: "6px", fontSize: "13px" }}>
                    Project Type:
                  </label>
                  <select
                    value={giaProjectType}
                    onChange={(e) => handleGiaConfigChange(e.target.value, giaAgencyType)}
                    className="select-field"
                    style={{ marginBottom: 0 }}
                  >
                    <option value="R&D Project">R&D Project (Form 4.A)</option>
                    <option value="R&D Program">R&D Program (Form 3 + 4.A)</option>
                    <option value="Non-R&D Project">Non-R&D Project (Form 4.B)</option>
                  </select>
                </div>

                <div className="col" style={{ minWidth: "220px" }}>
                  <label style={{ display: "block", fontWeight: 600, marginBottom: "6px", fontSize: "13px" }}>
                    Implementing Agency Type:
                  </label>
                  <select
                    value={giaAgencyType}
                    onChange={(e) => handleGiaConfigChange(giaProjectType, e.target.value)}
                    className="select-field"
                    style={{ marginBottom: 0 }}
                  >
                    <option value="SUC / HEI / LGU / RDI">SUC / HEI / LGU / RDI (15% Counterpart)</option>
                    <option value="NGO / NPO / PO / Private Entity">NGO / NPO / PO / Private Entity (20% Equity + Legal Docs)</option>
                  </select>
                </div>
              </div>
            )}

            {requiredDocs.map((doc, idx) => {
              const isConditional = CONDITIONAL_DOCS.has(doc);
              const isMarkedNA = uploadedDocs[doc] === 'N/A';

              return (
                <div key={`${selectedProgram}_${status}_${doc}`} className="doc-row">
                  <div style={{ marginBottom: "8px" }}>
                    <strong>{doc}</strong>
                    {isConditional && <span style={{ fontSize: "12px", color: "#64748b", marginLeft: "6px" }}>(If applicable)</span>}
                  </div>

                  {isMarkedNA ? (
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <span className="badge" style={{ backgroundColor: "#e2e8f0", color: "#334155" }}>Marked as N/A</span>
                      <button onClick={() => handleToggleNA(doc, false)} className="btn btn-secondary" style={{ padding: "4px 10px", fontSize: "12px" }}>
                        Undo N/A
                      </button>
                    </div>
                  ) : uploadedDocs[doc] ? (
                    <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                      <span style={{ color: "#475569", fontSize: "13px", fontStyle: "italic" }}>
                        {getFileNameFromUrl(uploadedDocs[doc], doc)}
                      </span>
                      <a href={uploadedDocs[doc]} target="_blank" rel="noreferrer" className="doc-link">📄 View PDF</a>
                      <button onClick={() => handleDocDelete(doc)} className="btn btn-danger" style={{ padding: "6px 12px", fontSize: "12px" }}>Remove</button>
                    </div>
                  ) : (
                    <div style={{ display: "flex", alignItems: "center", gap: "14px", flexWrap: "wrap" }}>
                      <input
                        key={`file_${selectedProgram}_${status}_${idx}`}
                        type="file"
                        accept=".pdf,application/pdf"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleDocUpload(doc, file);
                          e.target.value = '';
                        }}
                        disabled={uploadingDoc === doc}
                      />
                      {uploadingDoc === doc && <span style={{ color: "#0038A8", fontSize: "13px" }}>Uploading & saving draft...</span>}
                      {isConditional && (
                        <label style={{ fontSize: "13px", color: "#475569", cursor: "pointer" }}>
                          <input
                            type="checkbox"
                            checked={false}
                            onChange={(e) => handleToggleNA(doc, e.target.checked)}
                            style={{ marginRight: "6px" }}
                          />
                          Not Applicable (N/A)
                        </label>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {/* OPTIONAL MISCELLANEOUS SUPPORTING DOCUMENTS (ALL PROGRAMS) */}
            <div className="doc-row" style={{ marginTop: "20px", borderStyle: "dashed", borderColor: "#94a3b8" }}>
              <div style={{ marginBottom: "8px" }}>
                <strong>Miscellaneous / Supporting Documents</strong>
                <span style={{ fontSize: "12px", color: "#64748b", marginLeft: "6px" }}>(Optional — extra certifications, photos, or annexes in PDF)</span>
              </div>

              {miscFiles.length > 0 && (
                <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginBottom: "12px" }}>
                  {miscFiles.map((item, idx) => (
                    <div key={`${item.url}_${idx}`} style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                      <span style={{ color: "#475569", fontSize: "13px", fontStyle: "italic" }}>{item.name}</span>
                      <a href={item.url} target="_blank" rel="noreferrer" className="doc-link">📄 View PDF</a>
                      <button onClick={() => handleMiscDelete(idx)} className="btn btn-danger" style={{ padding: "6px 12px", fontSize: "12px" }}>
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
                <input
                  key={`misc_${selectedProgram}_${status}_${miscFiles.length}`}
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleMiscUpload(file);
                    e.target.value = '';
                  }}
                  disabled={uploadingDoc === 'MISC_UPLOAD'}
                />
                {uploadingDoc === 'MISC_UPLOAD' && (
                  <span style={{ color: "#0038A8", fontSize: "13px" }}>Uploading miscellaneous file...</span>
                )}
              </div>
            </div>

            <button
              onClick={handleFinalSubmit}
              disabled={!allDocsUploaded}
              className={`btn btn-full ${submitBtnClass}`}
              style={{ marginTop: "12px", padding: "14px" }}
            >
              {allDocsUploaded
                ? (isRevisionStatus(status)
                    ? `Submit Revised ${selectedProgram} Application`
                    : selectedProgram === 'SETUP'
                      ? (status === 'phase2_draft' ? 'Submit Final Phase 2 SETUP Application' : 'Submit Phase 1 Documents for Screening')
                      : `Submit Final ${selectedProgram} Application`)
                : "Complete all required documents to unlock submit"}
            </button>
          </div>
        )}

        {/* Submitted / Pending / Final Result View */}
        {(status === 'pending' || status === 'phase2_pending' || status === 'accepted' || status === 'rejected') && (
          <div className={`card ${cardAccentClass}`}>
            <h3 style={{ marginTop: 0 }}>
              {selectedProgram} Application Status:{' '}
              {status === 'phase2_pending'
                ? 'PHASE 2 PENDING FINAL REVIEW'
                : (selectedProgram === 'SETUP' && status === 'pending' ? 'PHASE 1 PENDING REVIEW' : status.toUpperCase())}
            </h3>

            {selectedProgram === 'SETUP' && appData?.site_visit_date && (
              <div className="status-banner status-open">
                <strong>📅 Scheduled TNA Site Visit:</strong> {formatDateTime(appData.site_visit_date)}
              </div>
            )}

            {(status === 'pending' || status === 'phase2_pending') && (
              <div className="status-banner status-info">
                {selectedProgram === 'SETUP' && status === 'pending' ? (
                  <p style={{ margin: 0 }}>
                    <strong>What happens next:</strong> Your Phase 1 documents are under review. Once approved, you will receive an email with your proposed <strong>TNA site visit</strong> schedule and Phase 2 uploads will unlock here.
                  </p>
                ) : (
                  <p style={{ margin: 0 }}>
                    <strong>What happens next:</strong> Your complete application is under evaluation. You will be notified by email once a decision (Accepted, For Revision, or Rejected) is made.
                  </p>
                )}
              </div>
            )}

            {selectedProgram === 'GIA' && (
              <p style={{ fontSize: "14px", color: "#475569" }}>
                <strong>Project Type:</strong> {appData?.gia_project_type || 'R&D Project'} |{' '}
                <strong>Agency Type:</strong> {appData?.gia_agency_type || 'SUC / HEI / LGU / RDI'}
              </p>
            )}

            <h4>Your Submitted Documents</h4>
            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "16px" }}>
              {Object.entries(uploadedDocs).map(([docName, url]) => (
                url === 'N/A' ? (
                  <span key={docName} className="doc-link" style={{ backgroundColor: "#f1f5f9", color: "#64748b" }}>
                    {docName}: <strong>N/A</strong>
                  </span>
                ) : (
                  <a key={docName} href={url} target="_blank" rel="noreferrer" className="doc-link">
                    📄 View {docName}
                  </a>
                )
              ))}
            </div>

            {miscFiles.length > 0 && (
              <>
                <h4>Miscellaneous / Supporting Documents</h4>
                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "16px" }}>
                  {miscFiles.map((item, idx) => (
                    <a key={`${item.url}_${idx}`} href={item.url} target="_blank" rel="noreferrer" className="doc-link">
                      📎 {item.name}
                    </a>
                  ))}
                </div>
              </>
            )}

            {renderFeedbackLinks(appData)}

            {(status === 'accepted' || status === 'rejected') && (
              <div style={{ marginTop: "20px", paddingTop: "16px", borderTop: "1px solid #e2e8f0" }}>
                <button
                  onClick={handleSubmitAgain}
                  disabled={selectedProgram === 'GIA' && isGiaClosed}
                  className="btn btn-primary"
                >
                  {(selectedProgram === 'GIA' && isGiaClosed)
                    ? "GIA Closed (Cannot Submit Again)"
                    : `Submit Another ${selectedProgram} Application`}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // ==========================================
  // REVIEWER VIEWS
  // ==========================================
  if (role === 'reviewer') {
    if (selectedApp) {
      const isSetupPhase1Pending = selectedApp.program_type === 'SETUP' && selectedApp.status === 'pending';
      const isSetupPhase2Pending = selectedApp.program_type === 'SETUP' && selectedApp.status === 'phase2_pending';
      const isSinglePhasePending = (selectedApp.program_type === 'GIA' || selectedApp.program_type === 'CEST') && selectedApp.status === 'pending';
      const needsDecision = isSetupPhase1Pending || isSetupPhase2Pending || isSinglePhasePending;

      const selectedCardClass =
        selectedApp.program_type === 'SETUP'
          ? 'card-setup'
          : selectedApp.program_type === 'CEST'
            ? 'card-cest'
            : 'card-gia';

      const selectedBadgeClass =
        selectedApp.program_type === 'SETUP'
          ? 'badge-setup'
          : selectedApp.program_type === 'CEST'
            ? 'badge-cest'
            : 'badge-gia';

      const appMiscFiles = Array.isArray(selectedApp.misc_files) ? selectedApp.misc_files : [];

      return (
        <div className="container">
          <button
            onClick={() => {
              setSelectedApp(null);
              handleRemoveCommentFile();
              setSiteVisitDateInput('');
              setReviewerAltDateInput('');
            }}
            className="btn btn-secondary"
            style={{ marginBottom: "20px" }}
          >
            ← Back to Reviewer Dashboard
          </button>

          <div className={`card ${selectedCardClass}`}>
            <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap", marginBottom: "12px" }}>
              <span className={`badge ${selectedBadgeClass}`}>
                {selectedApp.program_type}
              </span>
              {selectedApp.program_type === 'SETUP' && (
                <span className="badge" style={{ backgroundColor: "#e2e8f0", color: "#1e293b" }}>
                  {selectedApp.status === 'pending'
                    ? 'Phase 1 (Pre-Site Visit)'
                    : selectedApp.status === 'phase1_revision'
                      ? 'Phase 1 (For Revision)'
                      : selectedApp.status === 'phase2_draft'
                        ? 'Phase 2 (Awaiting Docs)'
                        : selectedApp.status === 'phase2_pending'
                          ? 'Phase 2 (Post-Site Visit)'
                          : selectedApp.status === 'phase2_revision'
                            ? 'Phase 2 (For Revision)'
                            : 'Completed'}
                </span>
              )}
              {selectedApp.program_type === 'GIA' && selectedApp.gia_project_type && (
                <span className="badge" style={{ backgroundColor: "#eff6ff", color: "#1e40af" }}>{selectedApp.gia_project_type}</span>
              )}
              {selectedApp.program_type === 'GIA' && selectedApp.gia_agency_type && (
                <span className="badge" style={{ backgroundColor: "#f3e8ff", color: "#6b21a8" }}>{selectedApp.gia_agency_type}</span>
              )}
              <span style={{ fontWeight: 700, fontSize: "13px", marginLeft: "auto" }}>Status: {selectedApp.status.toUpperCase()}</span>
            </div>

            <h2 style={{ marginTop: 0, marginBottom: "6px" }}>{selectedApp.users?.business_name || "Unknown Entity"}</h2>
            <p style={{ margin: "4px 0", fontSize: "14px", color: "#475569" }}>
              <strong>Email:</strong> {selectedApp.applicant_email} | <strong>Contact:</strong> {selectedApp.users?.contact_number || "N/A"}
            </p>
            <p style={{ margin: "4px 0 16px 0", fontSize: "14px", color: "#475569" }}>
              <strong>Business / Plant / Office Address:</strong> {selectedApp.users?.business_address || "Not provided"}
            </p>

            {/* Compliance Period Status for Reviewer */}
            {renderComplianceBanner(selectedApp)}

            {/* Site Visit Status, Calendar Reminder & Reschedule Handling Box */}
            {selectedApp.site_visit_date && (
              <div className={`status-banner ${selectedApp.site_visit_status === 'reschedule_requested' ? 'status-warning' : 'status-open'}`}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
                  <div>
                    <strong>📅 Scheduled TNA Site Visit:</strong> {formatDateTime(selectedApp.site_visit_date)}{' '}
                    <strong>
                      ({selectedApp.site_visit_status === 'confirmed'
                        ? 'CONFIRMED BY APPLICANT'
                        : selectedApp.site_visit_status === 'reschedule_requested'
                          ? 'RESCHEDULE REQUESTED'
                          : 'AWAITING APPLICANT CONFIRMATION'})
                    </strong>
                    <div style={{ fontSize: "12px", marginTop: "4px" }}>
                      🔔 Automated email reminders armed for <strong>1 day before</strong> and <strong>hours before</strong> visit.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadTnaCalendarInvite(selectedApp)}
                    className="btn btn-secondary"
                    style={{ fontSize: "12px", padding: "7px 12px" }}
                  >
                    📆 Add to Calendar (.ics)
                  </button>
                </div>

                {selectedApp.site_visit_status === 'reschedule_requested' && (
                  <div style={{ marginTop: "12px", paddingTop: "12px", borderTop: "1px solid #fcd34d" }}>
                    <p style={{ margin: "0 0 6px 0" }}>
                      <strong>Applicant's Proposed Date:</strong> {selectedApp.proposed_site_visit_date ? formatDateTime(selectedApp.proposed_site_visit_date) : 'N/A'}
                    </p>
                    <p style={{ margin: "0 0 12px 0" }}>
                      <strong>Reason:</strong> {selectedApp.reschedule_reason || 'None provided'}
                    </p>
                    <button
                      onClick={() => handleReviewerUpdateSiteVisit(selectedApp, selectedApp.proposed_site_visit_date)}
                      className="btn btn-setup"
                      style={{ marginBottom: "12px" }}
                    >
                      ✓ Approve Proposed Date
                    </button>
                    <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
                      <span style={{ fontSize: "13px" }}>Or set an alternative date:</span>
                      <input
                        type="datetime-local"
                        value={reviewerAltDateInput}
                        onChange={(e) => setReviewerAltDateInput(e.target.value)}
                        className="input-field"
                        style={{ width: "auto", marginBottom: 0 }}
                      />
                      <button
                        onClick={() => reviewerAltDateInput && handleReviewerUpdateSiteVisit(selectedApp, new Date(reviewerAltDateInput).toISOString())}
                        className="btn btn-primary"
                      >
                        Set Alternative Date
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            <hr style={{ border: "none", borderTop: "1px solid #e2e8f0", margin: "20px 0" }} />
            <h3>Submitted Required Documents</h3>
            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "20px" }}>
              {Object.entries(selectedApp.document_urls || {}).map(([docName, url]) => (
                url === 'N/A' ? (
                  <span key={docName} className="doc-link" style={{ backgroundColor: "#f1f5f9", color: "#64748b" }}>
                    {docName}: <strong>N/A</strong>
                  </span>
                ) : (
                  <a key={docName} href={url} target="_blank" rel="noreferrer" className="doc-link">
                    📄 View {docName}
                  </a>
                )
              ))}
            </div>

            {appMiscFiles.length > 0 && (
              <>
                <h3>Miscellaneous / Supporting Documents</h3>
                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "20px" }}>
                  {appMiscFiles.map((item, idx) => (
                    <a key={`${item.url}_${idx}`} href={item.url} target="_blank" rel="noreferrer" className="doc-link">
                      📎 {item.name}
                    </a>
                  ))}
                </div>
              </>
            )}

            {renderFeedbackLinks(selectedApp)}

            {needsDecision ? (
              <div className="doc-row" style={{ marginTop: "20px" }}>
                <h4 style={{ marginTop: 0 }}>
                  {isSetupPhase1Pending
                    ? 'Phase 1 Screening Decision (Pre-Site Visit)'
                    : isSetupPhase2Pending
                      ? 'Phase 2 Final Decision (Post-Site Visit)'
                      : `${selectedApp.program_type} Review Decision`}
                </h4>

                {isSetupPhase1Pending && (
                  <div className="status-banner status-open">
                    <label style={{ display: "block", fontWeight: 600, marginBottom: "6px" }}>
                      📅 Schedule TNA Site Visit (Required if Approving Phase 1):
                    </label>
                    <input
                      type="datetime-local"
                      value={siteVisitDateInput}
                      onChange={(e) => setSiteVisitDateInput(e.target.value)}
                      className="input-field"
                      style={{ width: "auto", marginBottom: 0 }}
                    />
                  </div>
                )}

                <p style={{ color: "#dc2626", fontSize: "13px", fontWeight: 600, marginBottom: "8px" }}>
                  * Reviewer Comment / Evaluation PDF is required
                </p>

                {!commentFile ? (
                  <input
                    ref={commentInputRef}
                    type="file"
                    accept=".pdf,application/pdf"
                    onChange={(e) => handleSelectCommentFile(e.target.files?.[0] || null)}
                  />
                ) : (
                  <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", marginBottom: "8px" }}>
                    <span style={{ color: "#334155", fontSize: "13px", fontStyle: "italic" }}>
                      {commentFile.name}
                    </span>
                    {commentPreviewUrl && (
                      <a href={commentPreviewUrl} target="_blank" rel="noreferrer" className="doc-link">
                        📄 View PDF
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={handleRemoveCommentFile}
                      className="btn btn-danger"
                      style={{ padding: "6px 12px", fontSize: "12px" }}
                    >
                      Remove
                    </button>
                  </div>
                )}

                {uploadingDoc === 'feedback' && <span style={{ color: "#0038A8", marginLeft: "10px" }}>Processing...</span>}

                <div style={{ display: "flex", gap: "10px", marginTop: "16px", flexWrap: "wrap" }}>
                  {isSetupPhase1Pending ? (
                    <>
                      <button onClick={() => handleDecision(selectedApp, 'phase2_draft')} disabled={uploadingDoc === 'feedback'} className="btn btn-setup">
                        Approve & Schedule Site Visit (Unlock Phase 2)
                      </button>
                      <button onClick={() => handleDecision(selectedApp, 'phase1_revision')} disabled={uploadingDoc === 'feedback'} className="btn btn-warning">
                        For Revision (20-Day Compliance)
                      </button>
                      <button onClick={() => handleDecision(selectedApp, 'rejected')} disabled={uploadingDoc === 'feedback'} className="btn btn-danger">
                        Reject Application
                      </button>
                    </>
                  ) : (
                    <>
                      <button onClick={() => handleDecision(selectedApp, 'accepted')} disabled={uploadingDoc === 'feedback'} className="btn btn-setup">
                        {isSetupPhase2Pending ? 'Final Accept SETUP Proposal' : 'Accept Proposal'}
                      </button>
                      <button
                        onClick={() => handleDecision(selectedApp, isSetupPhase2Pending ? 'phase2_revision' : 'revision')}
                        disabled={uploadingDoc === 'feedback'}
                        className="btn btn-warning"
                      >
                        For Revision (20-Day Compliance)
                      </button>
                      <button onClick={() => handleDecision(selectedApp, 'rejected')} disabled={uploadingDoc === 'feedback'} className="btn btn-danger">
                        {isSetupPhase2Pending ? 'Final Reject SETUP Proposal' : 'Reject Proposal'}
                      </button>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <div className="status-banner status-info" style={{ marginTop: "20px", marginBottom: 0 }}>
                <strong>
                  {selectedApp.status === 'phase2_draft'
                    ? 'Awaiting Applicant Phase 2 Documents (Site Visit / TNA Stage)'
                    : isRevisionStatus(selectedApp.status)
                      ? 'Returned to Applicant for Revision (Awaiting Compliance Submission)'
                      : `Archived Decision: ${selectedApp.status.toUpperCase()}`}
                </strong>
              </div>
            )}
          </div>
        </div>
      );
    }

    const pendingCount = allApps.filter(a => a.status === 'pending' || a.status === 'phase2_pending').length;
    const revisionCount = allApps.filter(a => isRevisionStatus(a.status)).length;
    const phase2Count = allApps.filter(a => a.status === 'phase2_draft').length;
    const acceptedCount = allApps.filter(a => a.status === 'accepted').length;
    const rejectedCount = allApps.filter(a => a.status === 'rejected').length;

    const filteredApps = allApps.filter(app => {
      if (reviewerTab === 'pending') return app.status === 'pending' || app.status === 'phase2_pending';
      if (reviewerTab === 'revision') return isRevisionStatus(app.status);
      return app.status === reviewerTab;
    });

    const giaApps = filteredApps.filter(app => app.program_type === 'GIA');
    const setupApps = filteredApps.filter(app => app.program_type === 'SETUP');
    const cestApps = filteredApps.filter(app => app.program_type === 'CEST');

    return (
      <div className="container">
        <div className="header-bar">
          <span className="header-title">DOST Reviewer Portal</span>
          <button onClick={() => supabase.auth.signOut()} className="btn btn-danger">Log Out</button>
        </div>

        <div className="card card-gia">
          <h3 style={{ marginTop: 0, color: "#0038A8" }}>GIA Application Deadline</h3>
          <p style={{ fontSize: "14px", color: "#475569", marginTop: 0 }}>
            Current GIA Deadline: <strong>{giaDeadline ? formatDateTime(giaDeadline.toISOString()) : 'Not set'}</strong>{' '}
            <span>({isGiaClosed ? 'CLOSED' : 'OPEN'})</span> — SETUP & CEST are open year-round.
          </p>
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
            <input
              type="datetime-local"
              value={newGiaDeadlineInput}
              onChange={e => setNewGiaDeadlineInput(e.target.value)}
              className="input-field"
              style={{ width: "auto", marginBottom: 0 }}
            />
            <button onClick={handleUpdateGiaDeadline} className="btn btn-primary">Set GIA Deadline</button>
          </div>
        </div>

        <div className="tab-bar">
          <button onClick={() => setReviewerTab('pending')} className={`btn ${reviewerTab === 'pending' ? 'btn-primary' : 'btn-secondary'}`}>
            Pending Review ({pendingCount})
          </button>
          <button onClick={() => setReviewerTab('revision')} className={`btn ${reviewerTab === 'revision' ? 'btn-warning' : 'btn-secondary'}`}>
            For Revision ({revisionCount})
          </button>
          <button onClick={() => setReviewerTab('phase2_draft')} className={`btn ${reviewerTab === 'phase2_draft' ? 'btn-setup' : 'btn-secondary'}`}>
            SETUP Site Visit / Phase 2 ({phase2Count})
          </button>
          <button onClick={() => setReviewerTab('accepted')} className={`btn ${reviewerTab === 'accepted' ? 'btn-setup' : 'btn-secondary'}`}>
            Accepted Archive ({acceptedCount})
          </button>
          <button onClick={() => setReviewerTab('rejected')} className={`btn ${reviewerTab === 'rejected' ? 'btn-danger' : 'btn-secondary'}`}>
            Rejected Archive ({rejectedCount})
          </button>
        </div>

        <div className="row">
          <div className="col card card-gia">
            <h2 style={{ marginTop: 0, color: "#0038A8" }}>GIA ({giaApps.length})</h2>
            {giaApps.length === 0 && <p style={{ color: "#64748b" }}>No GIA applications in this folder.</p>}
            {giaApps.map(app => (
              <div key={app.id} onClick={() => setSelectedApp(app)} className="app-list-item">
                <strong>📁 {app.users?.business_name || "Unknown Entity"}</strong>
                {app.gia_project_type && <span style={{ fontSize: "12px", marginLeft: "6px", color: "#0038A8" }}>({app.gia_project_type})</span>}
                <div style={{ fontSize: "12px", color: "#64748b", marginTop: "4px" }}>{app.applicant_email}</div>
                {isRevisionStatus(app.status) && app.compliance_45d_deadline && (
                  <div style={{ fontSize: "11.5px", color: "#b45309", marginTop: "4px", fontWeight: 600 }}>
                    ⏳ 20d: {formatDateTime(app.compliance_20d_deadline)} | Max 45d: {formatDateTime(app.compliance_45d_deadline)}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="col card card-setup">
            <h2 style={{ marginTop: 0, color: "#0d9488" }}>SETUP ({setupApps.length})</h2>
            {setupApps.length === 0 && <p style={{ color: "#64748b" }}>No SETUP applications in this folder.</p>}
            {setupApps.map(app => (
              <div
                key={app.id}
                onClick={() => setSelectedApp(app)}
                className="app-list-item"
                style={app.site_visit_status === 'reschedule_requested' ? { borderColor: "#f59e0b", borderWidth: "2px" } : undefined}
              >
                <strong>📁 {app.users?.business_name || "Unknown Business"}</strong>
                {(app.status === 'pending' || app.status === 'phase1_revision') && (
                  <span style={{ fontSize: "12px", marginLeft: "6px", color: "#0038A8", fontWeight: 600 }}>(Phase 1)</span>
                )}
                {(app.status === 'phase2_pending' || app.status === 'phase2_revision') && (
                  <span style={{ fontSize: "12px", marginLeft: "6px", color: "#d97706", fontWeight: 600 }}>(Phase 2)</span>
                )}
                <div style={{ fontSize: "12px", color: "#64748b", marginTop: "4px" }}>{app.applicant_email}</div>
                {app.site_visit_date && (
                  <div style={{ fontSize: "12px", color: app.site_visit_status === 'reschedule_requested' ? "#b45309" : "#0f766e", marginTop: "4px", fontWeight: 600 }}>
                    📅 Site Visit: {formatDateTime(app.site_visit_date)}
                    {app.site_visit_status === 'reschedule_requested' && ' — ⚠ RESCHEDULE REQUESTED'}
                    {app.site_visit_status === 'confirmed' && ' — ✓ Confirmed'}
                  </div>
                )}
                {isRevisionStatus(app.status) && app.compliance_45d_deadline && (
                  <div style={{ fontSize: "11.5px", color: "#b45309", marginTop: "4px", fontWeight: 600 }}>
                    ⏳ 20d: {formatDateTime(app.compliance_20d_deadline)} | Max 45d: {formatDateTime(app.compliance_45d_deadline)}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="col card card-cest">
            <h2 style={{ marginTop: 0, color: "#d97706" }}>CEST ({cestApps.length})</h2>
            {cestApps.length === 0 && <p style={{ color: "#64748b" }}>No CEST applications in this folder.</p>}
            {cestApps.map(app => (
              <div key={app.id} onClick={() => setSelectedApp(app)} className="app-list-item">
                <strong>📁 {app.users?.business_name || "Unknown Organization"}</strong>
                <div style={{ fontSize: "12px", color: "#64748b", marginTop: "4px" }}>{app.applicant_email}</div>
                {isRevisionStatus(app.status) && app.compliance_45d_deadline && (
                  <div style={{ fontSize: "11.5px", color: "#b45309", marginTop: "4px", fontWeight: 600 }}>
                    ⏳ 20d: {formatDateTime(app.compliance_20d_deadline)} | Max 45d: {formatDateTime(app.compliance_45d_deadline)}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }
}

export default App;