import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeMetrics,
  getFileSelectionLabel,
  getGraduationLabel,
  getGraduationYearOptions,
  getOfflineCbtLabel,
  isValidIndonesianPhone,
  normalizeIndonesianPhone,
  parseIndonesianDate,
  parseIndonesianTimestamp,
} from '../src/utils/metrics.ts';
import { buildStudentActivityFeed } from '../src/utils/activityFeed.ts';
import {
  DEFAULT_APPLICANTS_SEED,
  DEFAULT_SITE_CONFIG,
  createBaseDocuments,
  createBaseFinances,
} from '../src/constants/defaultPmbState.ts';
import { idDict } from '../src/i18n/id.ts';
import { enDict } from '../src/i18n/en.ts';
import { zhDict } from '../src/i18n/zh.ts';
import {
  translateAnnouncement,
  translateAnnouncementCategory,
  translateDocumentField,
  translateFinanceField,
  translateGender,
  translateLoginFlowSteps,
  translateProdi,
  translateReligion,
  translateSiteConfigText,
  translateTrack,
} from '../src/i18n/domainLabels.ts';
import { getPdfCopy, resolvePdfLanguage } from '../src/utils/pdfExport.ts';

describe('PMB Domain Metrics & Two-Stage Step Progression', () => {
  it('computes step 2 when biodata or document verification is incomplete', () => {
    const emptyApplicant = structuredClone(DEFAULT_APPLICANTS_SEED[0]);
    emptyApplicant.student.nik = '';
    emptyApplicant.student.prodi = 'S1 Farmasi';
    const m = computeMetrics(emptyApplicant);
    assert.equal(m.isDataComplete, false);
    assert.equal(m.currentStep, 2);

    const completeBioPendingDocs = structuredClone(DEFAULT_APPLICANTS_SEED[1]);
    completeBioPendingDocs.documents = createBaseDocuments(
      'pending_all',
      DEFAULT_SITE_CONFIG.documentTemplates
    );
    const m2 = computeMetrics(completeBioPendingDocs);
    assert.equal(m2.isDataComplete, true);
    assert.equal(m2.isDocsVerified, false);
    assert.equal(m2.currentStep, 2);
  });

  it('computes step 3 when biodata and documents are verified but finance is unpaid', () => {
    const app = structuredClone(DEFAULT_APPLICANTS_SEED[1]);
    app.documents = createBaseDocuments(
      'verified_all',
      DEFAULT_SITE_CONFIG.documentTemplates
    );
    app.finances = createBaseFinances(
      '00202',
      'empty',
      DEFAULT_SITE_CONFIG.financeTemplates
    );
    app.fileSelectionStatus = 'dalam_proses';
    app.graduationStatus = 'dalam_proses';
    const m = computeMetrics(app);
    assert.equal(m.isDataComplete, true);
    assert.equal(m.isDocsVerified, true);
    assert.equal(m.isFinanceCleared, false);
    assert.equal(m.isCardUnlocked, false);
    assert.equal(m.currentStep, 3);
  });

  it('computes step 4 and locks Participant Card when waiting for or failed test eligibility screening', () => {
    const waitingApp = structuredClone(DEFAULT_APPLICANTS_SEED[6]);
    waitingApp.fileSelectionStatus = 'dalam_proses';
    waitingApp.graduationStatus = 'dalam_proses';
    const mWait = computeMetrics(waitingApp);
    assert.equal(mWait.isAllRequirementsComplete, true);
    assert.equal(mWait.overallPct, 100);
    assert.equal(mWait.isFileSelectionPassed, false);
    assert.equal(mWait.isCardUnlocked, false);
    assert.equal(mWait.currentStep, 4);

    const failedApp = structuredClone(DEFAULT_APPLICANTS_SEED[9]);
    failedApp.fileSelectionStatus = 'tidak_lulus_berkas';
    const mFail = computeMetrics(failedApp);
    assert.equal(mFail.isAllRequirementsComplete, true);
    assert.equal(mFail.isFileSelectionFailed, true);
    assert.equal(mFail.isCardUnlocked, false);
    assert.equal(mFail.currentStep, 4);
  });

  it('computes step 5 for Offline CBT and step 6 after Offline CBT / graduation completion', () => {
    const app = structuredClone(DEFAULT_APPLICANTS_SEED[4]);
    app.documents = createBaseDocuments(
      'verified_all',
      DEFAULT_SITE_CONFIG.documentTemplates
    );
    app.finances = createBaseFinances(
      '00205',
      'paid_all',
      DEFAULT_SITE_CONFIG.financeTemplates
    );
    app.fileSelectionStatus = 'lulus_berkas';
    app.offlineCbtStatus = 'belum_tes';
    app.graduationStatus = 'dalam_proses';
    const m = computeMetrics(app);
    assert.equal(m.isAllRequirementsComplete, true);
    assert.equal(m.isFileSelectionPassed, true);
    assert.equal(m.isCardUnlocked, true);
    assert.equal(m.currentStep, 5);

    app.offlineCbtStatus = 'lulus_tes';
    const mTested = computeMetrics(app);
    assert.equal(mTested.isCardUnlocked, true);
    assert.equal(mTested.currentStep, 6);

    app.offlineCbtStatus = 'belum_tes';
    app.graduationStatus = 'lulus';
    const mGrad = computeMetrics(app);
    assert.equal(mGrad.isCardUnlocked, true);
    assert.equal(mGrad.currentStep, 6);
  });

  it('formats Seleksi Berkas and Offline CBT labels across languages', () => {
    assert.equal(getFileSelectionLabel('dalam_proses'), 'Menunggu Seleksi Berkas');
    assert.equal(getFileSelectionLabel('lulus_berkas'), 'Lulus Seleksi Berkas');
    assert.equal(
      getFileSelectionLabel('tidak_lulus_berkas'),
      'Tidak Lulus Seleksi Berkas'
    );

    assert.equal(
      getOfflineCbtLabel('belum_tes', 'id'),
      'Belum Mengikuti Tes (Offline)'
    );
    assert.equal(
      getOfflineCbtLabel('lulus_tes', 'id'),
      'Sudah Tes · Lulus Tes CBT'
    );
    assert.equal(
      getOfflineCbtLabel('tidak_lulus_tes', 'en'),
      'Tested · Did Not Pass CBT'
    );
    assert.equal(
      getOfflineCbtLabel('lulus_tes', 'zh'),
      '已参加线下机考 · 通过'
    );
  });
});

describe('Graduation Year Options & Phone Validation', () => {
  it('generates dynamic graduation years including reference year and custom fallback', () => {
    const years = getGraduationYearOptions(2026);
    assert.equal(years[0], '2026');
    assert.equal(years[years.length - 1], '2020');
    assert.equal(years.length, 7);

    const withLegacy = getGraduationYearOptions(2026, '2018');
    assert.equal(withLegacy[0], '2018');
  });

  it('accepts and normalizes 08, +62, and 62 Indonesian mobile numbers', () => {
    assert.equal(isValidIndonesianPhone('0812-3456-7890'), true);
    assert.equal(isValidIndonesianPhone('+62 812 3456 7890'), true);
    assert.equal(isValidIndonesianPhone('6281234567890'), true);
    assert.equal(normalizeIndonesianPhone('+62 812-3456-7890'), '081234567890');
    assert.equal(normalizeIndonesianPhone('6281234567890'), '081234567890');

    assert.equal(isValidIndonesianPhone('12345'), false);
    assert.equal(isValidIndonesianPhone('0215551234'), false);
  });
});

describe('Indonesian Date Parser & Seed Hygiene', () => {
  it('parses Indonesian month strings and ISO dates accurately', () => {
    const indo = parseIndonesianDate('30 Mei 2026');
    assert.ok(indo instanceof Date);
    assert.equal(indo.getFullYear(), 2026);
    assert.equal(indo.getMonth(), 4);
    assert.equal(indo.getDate(), 30);

    const iso = parseIndonesianDate('2026-08-15');
    assert.ok(iso instanceof Date);
    assert.equal(iso.getFullYear(), 2026);
    assert.equal(iso.getMonth(), 7);
    assert.equal(iso.getDate(), 15);

    assert.equal(parseIndonesianDate('invalid-date'), null);
  });

  it('provides 15 unique seed applicants with valid fileSelectionStatus and no plaintext passwords', () => {
    assert.equal(DEFAULT_APPLICANTS_SEED.length, 15);
    const regNumbers = new Set(DEFAULT_APPLICANTS_SEED.map((s) => s.registrationNumber));
    const emails = new Set(DEFAULT_APPLICANTS_SEED.map((s) => s.student.email.toLowerCase()));
    assert.equal(regNumbers.size, 15);
    assert.equal(emails.size, 15);

    const allowedFileStatuses = new Set([
      'dalam_proses',
      'lulus_berkas',
      'tidak_lulus_berkas',
    ]);
    for (const seed of DEFAULT_APPLICANTS_SEED) {
      assert.equal('password' in seed, false);
      assert.equal(seed.hasPassword, false);
      assert.equal(allowedFileStatuses.has(seed.fileSelectionStatus), true);
    }
  });
});

function collectShapeIssues(
  base: unknown,
  target: unknown,
  path: string,
  issues: string[]
) {
  if (typeof base === 'string') {
    if (typeof target !== 'string' || target.trim().length === 0) {
      issues.push(`${path} must be a non-empty string`);
    }
    return;
  }
  if (typeof base === 'function') {
    if (typeof target !== 'function') {
      issues.push(`${path} must be a function`);
    }
    return;
  }
  if (Array.isArray(base)) {
    if (!Array.isArray(target) || target.length !== base.length) {
      issues.push(`${path} array length mismatch`);
      return;
    }
    for (let i = 0; i < base.length; i++) {
      collectShapeIssues(base[i], target[i], `${path}[${i}]`, issues);
    }
    return;
  }
  if (base && typeof base === 'object') {
    if (!target || typeof target !== 'object') {
      issues.push(`${path} must be an object`);
      return;
    }
    const baseObj = base as Record<string, unknown>;
    const targetObj = target as Record<string, unknown>;
    for (const key of Object.keys(baseObj)) {
      if (!(key in targetObj)) {
        issues.push(`${path}.${key} is missing`);
      } else {
        collectShapeIssues(baseObj[key], targetObj[key], `${path}.${key}`, issues);
      }
    }
  }
}

describe('Multilingual i18n Dictionaries, Domain Translators & PDF Fallback', () => {
  it('maintains complete dictionary parity across id, en, and zh', () => {
    const enIssues: string[] = [];
    const zhIssues: string[] = [];
    collectShapeIssues(idDict, enDict, 'enDict', enIssues);
    collectShapeIssues(idDict, zhDict, 'zhDict', zhIssues);
    assert.deepEqual(enIssues, []);
    assert.deepEqual(zhIssues, []);
  });

  it('translates status labels across id, en, and zh', () => {
    assert.equal(getFileSelectionLabel('lulus_berkas', 'en'), 'Passed Document Screening');
    assert.equal(getFileSelectionLabel('tidak_lulus_berkas', 'zh'), '材料初审未通过');
    assert.equal(getGraduationLabel('lulus', 'id'), 'Lulus Seleksi');
    assert.equal(getGraduationLabel('lulus', 'en'), 'Accepted');
    assert.equal(getGraduationLabel('lulus', 'zh'), '正式录取');
  });

  it('translates domain entities while preserving fallback on custom values', () => {
    assert.equal(translateProdi('S1 Farmasi', 'en'), 'B.Sc. in Pharmacy');
    assert.equal(translateProdi('S1 Farmasi', 'zh'), '药学本科 (S1)');
    assert.equal(translateProdi('Custom Prodi', 'en'), 'Custom Prodi');

    assert.equal(translateTrack('Gelombang 1 - Reguler', 'en'), 'Batch 1 - Regular Track');
    assert.equal(translateGender('Perempuan', 'zh'), '女');
    assert.equal(translateReligion('Islam', 'zh'), '伊斯兰教');
    assert.equal(translateAnnouncementCategory('Kelulusan', 'en'), 'Graduation & Results');

    assert.equal(
      translateDocumentField('ktp', 'name', 'Scan KTP / Kartu Pelajar', 'en'),
      'ID Card (KTP) / Student Card Scan'
    );
    assert.equal(
      translateFinanceField('fin-pendaftaran', 'title', 'Fallback', 'zh'),
      '新生报名与申请表工本费'
    );

    const translatedAnn = translateAnnouncement(
      DEFAULT_SITE_CONFIG.announcements[0],
      'en'
    );
    assert.equal(translatedAnn.category, 'Administration');
    assert.match(translatedAnn.title, /Batch 1/);

    const translatedAnn2 = translateAnnouncement(
      DEFAULT_SITE_CONFIG.announcements[1],
      'en'
    );
    assert.doesNotMatch(translatedAnn2.title, /CBT/i);
    assert.doesNotMatch(translatedAnn2.description, /CBT/i);

    assert.equal(
      translateSiteConfigText(
        'loginHeadline',
        DEFAULT_SITE_CONFIG.loginHeadline,
        'en'
      ),
      'New Student Admissions Portal'
    );
    assert.equal(
      translateSiteConfigText('loginHeadline', 'Custom Portal Title', 'en'),
      'Custom Portal Title'
    );

    const enSteps = translateLoginFlowSteps(DEFAULT_SITE_CONFIG.loginFlowSteps, 'en');
    assert.equal(enSteps.length, 5);
    assert.match(enSteps[4], /Offline CBT/);

    const zhSteps = translateLoginFlowSteps(DEFAULT_SITE_CONFIG.loginFlowSteps, 'zh');
    assert.equal(zhSteps.length, 5);
    assert.match(zhSteps[4], /线下机考/);

    const customSteps = [
      'Custom step one',
      ...(DEFAULT_SITE_CONFIG.loginFlowSteps ?? []).slice(1),
    ];
    const translatedCustom = translateLoginFlowSteps(customSteps, 'en');
    assert.equal(translatedCustom[0], 'Custom step one');
    assert.equal(
      translatedCustom[1],
      'Complete biodata, select a study program & upload documents'
    );
  });

  it('resolves PDF export language safely to Latin scripts (id or en fallback for zh)', () => {
    assert.equal(resolvePdfLanguage('id'), 'id');
    assert.equal(resolvePdfLanguage('en'), 'en');
    assert.equal(resolvePdfLanguage('zh'), 'en');

    const enCopy = getPdfCopy('zh');
    assert.equal(enCopy.pdfLang, 'en');
    assert.equal(enCopy.cardTitle, 'PARTICIPANT CARD & ADMISSIONS COMPLETION RECORD');

    const idCopy = getPdfCopy('id');
    assert.equal(idCopy.pdfLang, 'id');
    assert.equal(idCopy.cardTitle, 'KARTU PESERTA & BUKTI KELENGKAPAN PMB');
  });

  it('builds chronological student-scoped activity feed across id, en, and zh', () => {
    const parsedWithDot = parseIndonesianTimestamp('12 Mei 2026, 09.30');
    const parsedWithColon = parseIndonesianTimestamp('12 Mei 2026, 10:15');
    assert.ok(parsedWithColon > parsedWithDot);

    const student = structuredClone(DEFAULT_APPLICANTS_SEED[4]);
    const otherStudentId = DEFAULT_APPLICANTS_SEED[0].id;
    student.registeredAt = '01 Mei 2026, 08:00';
    student.fileSelectionUpdatedAt = undefined;
    student.offlineCbtStatus = 'belum_tes';
    student.offlineCbtUpdatedAt = undefined;
    student.documents[0].status = 'verified';
    student.documents[0].verifiedAt = '10 Mei 2026, 09:00';
    student.finances[0].status = 'paid';
    student.finances[0].paidAt = '10 Mei 2026, 08:00';
    student.finances[0].verifiedAt = '11 Mei 2026, 14:20';

    const logs = [
      {
        id: 'nudge-own',
        applicantId: student.id,
        recipientName: student.student.fullName,
        recipientEmail: student.student.email,
        registrationNumber: student.registrationNumber,
        reason: '1 dokumen belum diunggah',
        subject: 'Pengingat Kelengkapan PMB',
        sentAt: '12 Mei 2026, 11:00',
        deliveryMode: 'recorded' as const,
      },
      {
        id: 'nudge-other',
        applicantId: otherStudentId,
        recipientName: 'Other Applicant',
        recipientEmail: 'other@example.com',
        registrationNumber: 'PMB-OTHER',
        reason: 'Should never leak',
        subject: 'Pengingat Kelengkapan PMB',
        sentAt: '13 Mei 2026, 12:00',
        deliveryMode: 'smtp' as const,
      },
    ];

    const actLogs = [
      {
        id: 'act-nudge-dup',
        applicantId: student.id,
        type: 'email_nudge' as const,
        timestamp: '12 Mei 2026, 11:00',
        occurredAtIso: '2026-05-12T11:00:00.000Z',
        detail: '1 dokumen belum diunggah',
        deliveryMode: 'recorded' as const,
      },
      {
        id: 'act-other-doc',
        applicantId: otherStudentId,
        type: 'document_rejected' as const,
        timestamp: '13 Mei 2026, 15:00',
        occurredAtIso: '2026-05-13T15:00:00.000Z',
        entityId: 'ktp',
      },
    ];

    const feedEn = buildStudentActivityFeed(student, logs, actLogs, 'en', enDict);
    assert.equal(feedEn.some((e) => e.id === 'nudge-other' || e.id === 'act-other-doc'), false);
    assert.equal(feedEn.filter((e) => e.type === 'email_nudge').length, 1);
    assert.equal(feedEn[0].type, 'email_nudge');
    assert.ok(feedEn.some((e) => e.title === 'Document verified'));
    assert.ok(feedEn.some((e) => e.title === 'Payment received'));

    const feedZh = buildStudentActivityFeed(student, logs, actLogs, 'zh', zhDict);
    assert.ok(feedZh.some((e) => e.title === '材料已审核通过'));
    assert.ok(feedZh.some((e) => e.title === '已收到付款'));
  });
});
