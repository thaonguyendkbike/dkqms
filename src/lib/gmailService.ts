import { initializeApp, getApp, getApps } from 'firebase/app';
import { 
  getAuth, 
  signInWithPopup, 
  GoogleAuthProvider, 
  onAuthStateChanged, 
  User, 
  signOut 
} from 'firebase/auth';
// @ts-ignore
import firebaseConfig from '../../firebase-applet-config.json';

const safeConfig = {
  ...firebaseConfig,
  apiKey: firebaseConfig.apiKey || 'AIzaSyAz6X3rJv4ScGNSoo7fsuFUKyEd4VAQrac'
};
const app = getApps().length === 0 ? initializeApp(safeConfig) : getApp();
export const auth = getAuth(app);

const provider = new GoogleAuthProvider();
// Add Gmail scopes
provider.addScope('https://www.googleapis.com/auth/gmail.send');
provider.addScope('https://www.googleapis.com/auth/gmail.readonly');

// Auth states & flags
let isSigningIn = false;
let cachedAccessToken: string | null = null;

// Initialize auth listener
export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        if (onAuthFailure) onAuthFailure();
      }
    } else {
      cachedAccessToken = null;
      if (onAuthFailure) onAuthFailure();
    }
  });
};

// Start Google sign-in
export const googleSignIn = async (): Promise<{ user: User; accessToken: string } | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Không lấy được mã Access Token từ Google.');
    }

    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error: any) {
    console.error('Lỗi đăng nhập Google Auth:', error);
    throw error;
  } finally {
    isSigningIn = false;
  }
};

// Retrieve token
export const getAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken;
};

// Sign out
export const logout = async () => {
  await signOut(auth);
  cachedAccessToken = null;
};

// UTF-8 safe base64url encoder for RFC 2822 Emails
const makeRawEmail = (to: string, subject: string, htmlBody: string, lastMessageId?: string) => {
  const emailLines = [
    `To: ${to}`,
    'Content-Type: text/html; charset=utf-8',
    'MIME-Version: 1.0',
    `Subject: =?utf-8?B?${btoa(unescape(encodeURIComponent(subject)))}?=`,
  ];
  if (lastMessageId) {
    emailLines.push(`In-Reply-To: ${lastMessageId}`);
    emailLines.push(`References: ${lastMessageId}`);
  }
  emailLines.push('');
  emailLines.push(htmlBody);
  const email = emailLines.join('\r\n');

  // Convert string to UTF-8 bytes to prevent unicode breakage
  const utf8Bytes = new TextEncoder().encode(email);
  let binary = '';
  for (let i = 0; i < utf8Bytes.length; i++) {
    binary += String.fromCharCode(utf8Bytes[i]);
  }
  const base64 = btoa(binary);
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

// Send email via Gmail API with Thread Support
export const sendGmailMessage = async (
  token: string, 
  to: string, 
  subject: string, 
  htmlBody: string,
  threadId?: string,
  lastMessageId?: string
): Promise<{ id: string; threadId: string }> => {
  const raw = makeRawEmail(to, subject, htmlBody, lastMessageId);
  
  const bodyObj: any = { raw };
  if (threadId) {
    bodyObj.threadId = threadId;
  }
  
  const response = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(bodyObj)
  });
  
  if (!response.ok) {
    const errData = await response.json();
    throw new Error(errData.error?.message || 'Có lỗi xảy ra khi gọi Gmail API.');
  }
  
  return response.json();
};

// Search relative thread and fetch threadId + Internet Message-ID of the latest message in thread
export const searchGmailMessageForThread = async (
  token: string,
  subjectQuery: string
): Promise<{ threadId: string; lastMessageId: string; threadEmails?: string } | null> => {
  try {
    const q = encodeURIComponent(`subject:"${subjectQuery}"`);
    const listRes = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${q}&maxResults=3`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    
    if (!listRes.ok) {
      const errData = await listRes.json();
      throw new Error(errData.error?.message || 'Không thể tìm kiếm tin nhắn trên Gmail.');
    }
    
    const listData = await listRes.json();
    if (!listData.messages || listData.messages.length === 0) {
      return null;
    }
    
    // Gmail API returns messages sorted by date descending. The first item is the most recent.
    const latestMsg = listData.messages[0];
    const msgId = latestMsg.id;
    const threadId = latestMsg.threadId;
    
    // Fetch detailed message headers to extract standard Internet Message-ID
    const detailRes = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${msgId}`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    
    if (!detailRes.ok) {
      // Fallback if detail fetch fails
      return { threadId, lastMessageId: `<${msgId}@mail.gmail.com>` };
    }
    
    const detailData = await detailRes.json();
    const headers = detailData.payload?.headers || [];
    const messageIdHeader = headers.find((h: any) => h.name.toLowerCase() === 'message-id');
    const lastMessageId = messageIdHeader ? messageIdHeader.value : `<${msgId}@mail.gmail.com>`;
    
    // Extract To, Cc, From headers to get thread emails
    const toHeader = headers.find((h: any) => h.name.toLowerCase() === 'to')?.value || '';
    const ccHeader = headers.find((h: any) => h.name.toLowerCase() === 'cc')?.value || '';
    const fromHeader = headers.find((h: any) => h.name.toLowerCase() === 'from')?.value || '';
    
    // Parse email addresses from headers
    const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
    const allEmails = `${toHeader} ${ccHeader} ${fromHeader}`.match(emailRegex) || [];
    
    // De-duplicate and filter
    const uniqueEmails = Array.from(new Set(allEmails.map(e => e.toLowerCase().trim())));
    const threadEmails = uniqueEmails.join(', ');
    
    return { threadId, lastMessageId, threadEmails };
  } catch (error) {
    console.error('Lỗi khi định vị luồng thư của Gmail:', error);
    throw error;
  }
};

const getLastName = (fullName?: string): string => {
  if (!fullName) return '';
  const separators = /[,;/&\\+\|]|\s+và\s+|\s+and\s+/i;
  const parts = fullName.split(separators);
  if (parts.length > 1) {
    return parts
      .map(p => {
        const trimmed = p.trim();
        if (!trimmed) return '';
        const words = trimmed.split(/\s+/);
        return words[words.length - 1] || '';
      })
      .filter(Boolean)
      .join(', ');
  }
  const words = fullName.trim().split(/\s+/);
  return words[words.length - 1] || '';
};

// HELPER TO RENDER COMPACT OQC SECTION IN EMAILS
const renderOqcHtmlSection = (oqcList: any[], titleText: string) => {
  if (!oqcList || oqcList.length === 0) {
    return `
      <!-- OQC SECTION (EMPTY) -->
      <div style="margin-bottom: 16px;">
        <div style="font-size: 12.5px; font-weight: 800; color: #0f172a; text-transform: uppercase; padding-left: 8px; border-left: 3px solid #0284c7; margin-bottom: 6px;">
          ${titleText}
        </div>
        <div style="border: 1px dashed #cbd5e1; border-radius: 6px; padding: 10px 12px; background-color: #f8fafc; font-size: 12px; color: #64748b; text-align: center;">
          Chưa có dữ liệu nghiệm thu xuất xưởng (OQC) trong ngày này.
        </div>
      </div>
    `;
  }

  const totalOqc = oqcList.length;
  const passedList = oqcList.filter(rec => {
    if (rec.status === 'Đạt') return true;
    if (rec.status === 'Lỗi') return false;
    const details = rec.defectDetail ? rec.defectDetail.trim().toLowerCase() : '';
    if (!details || details === 'không' || details === 'sạch không lỗi' || details === 'ok' || details === 'pass' || details.includes('sạch')) {
      return true;
    }
    return false;
  });
  const passedOqc = passedList.length;
  const failedOqc = totalOqc - passedOqc;
  const yieldRate = totalOqc > 0 ? ((passedOqc / totalOqc) * 100).toFixed(1) : "100.0";
  const yieldColor = Number(yieldRate) >= 95 ? '#059669' : '#dc2626';

  const modelStatsMap = new Map<string, {
    model: string;
    total: number;
    passed: number;
    failed: number;
    defectMap: Map<string, number>;
  }>();

  oqcList.forEach(rec => {
    const rawModel = rec.model || 'Dòng xe khác';
    const modelName = rawModel.trim();
    if (!modelStatsMap.has(modelName)) {
      modelStatsMap.set(modelName, {
        model: modelName,
        total: 0,
        passed: 0,
        failed: 0,
        defectMap: new Map<string, number>()
      });
    }

    const stat = modelStatsMap.get(modelName)!;
    stat.total++;

    const isPassed = rec.status === 'Đạt' || (rec.status !== 'Lỗi' && (!rec.defectDetail || rec.defectDetail.trim() === '' || rec.defectDetail.trim().toLowerCase() === 'không' || rec.defectDetail.trim().toLowerCase() === 'ok' || rec.defectDetail.trim().toLowerCase() === 'pass'));

    if (isPassed) {
      stat.passed++;
    } else {
      stat.failed++;
      const defDetail = rec.defectDetail ? rec.defectDetail.trim() : 'Lỗi ngoại quan';
      const failedCountVal = Number(rec.failedCount) || 1;
      stat.defectMap.set(defDetail, (stat.defectMap.get(defDetail) || 0) + failedCountVal);
    }
  });

  const modelStatsList = Array.from(modelStatsMap.values()).map(stat => {
    const modelYield = stat.total > 0 ? ((stat.passed / stat.total) * 100).toFixed(1) : "100.0";
    const sortedDefects = Array.from(stat.defectMap.entries())
      .map(([defect, count]) => ({ defect, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 3);
    return {
      ...stat,
      yieldRate: modelYield,
      topDefects: sortedDefects
    };
  });

  const modelRowsHtml = modelStatsList.map((mStat) => {
    let defectSummaryText = '';
    if (mStat.topDefects.length === 0) {
      defectSummaryText = '<span style="color:#059669; font-weight:600;">Đạt 100% (không lỗi)</span>';
    } else {
      defectSummaryText = mStat.topDefects
        .map(d => `• ${d.defect} <strong style="color:#dc2626;">(${d.count} xe)</strong>`)
        .join(' &nbsp;');
    }

    return `
      <tr style="border-bottom: 1px solid #e2e8f0; font-size: 12px; background-color: #ffffff;">
        <td data-label="Model" style="padding: 7px 8px; font-weight: 800; color: #0f172a; white-space: nowrap;">${mStat.model}</td>
        <td data-label="Kiểm" style="padding: 7px 6px; text-align: center; font-weight: 700; color: #2563eb; white-space: nowrap;">${mStat.total}</td>
        <td data-label="Đạt" style="padding: 7px 6px; text-align: center; font-weight: 700; color: #059669; white-space: nowrap;">${mStat.passed}</td>
        <td data-label="Lỗi" style="padding: 7px 6px; text-align: center; font-weight: 700; color: ${mStat.failed > 0 ? '#dc2626' : '#64748b'}; white-space: nowrap;">${mStat.failed}</td>
        <td data-label="Tỷ lệ" style="padding: 7px 6px; text-align: center; font-weight: 800; color: ${Number(mStat.yieldRate) < 95 ? '#dc2626' : '#059669'}; white-space: nowrap;">${mStat.yieldRate}%</td>
        <td data-label="Top lỗi" style="padding: 7px 8px; color: #334155; line-height: 1.45; word-wrap: break-word;">${defectSummaryText}</td>
      </tr>
    `;
  }).join('');

  return `
    <!-- COMPACT OQC SECTION -->
    <div style="margin-bottom: 16px;">
      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 8px;">
        <tr>
          <td style="font-size: 12.5px; font-weight: 800; color: #0f172a; text-transform: uppercase; padding-left: 8px; border-left: 3px solid #0284c7;">
            ${titleText}
          </td>
          <td style="text-align: right; font-size: 11.5px; color: #475569; white-space: nowrap;">
            Tổng: <strong style="color: #0f172a;">${totalOqc}</strong> &nbsp;|&nbsp;
            Đạt: <strong style="color: #059669;">${passedOqc}</strong> &nbsp;|&nbsp;
            Lỗi: <strong style="color: ${failedOqc > 0 ? '#dc2626' : '#64748b'};">${failedOqc}</strong> &nbsp;|&nbsp;
            <strong style="color: ${yieldColor};">Yield ${yieldRate}%</strong>
          </td>
        </tr>
      </table>
      <table class="responsive-table" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; border-collapse: collapse; font-size: 12px; border: 1px solid #cbd5e1; text-align: left;">
        <thead>
          <tr style="background-color: #f1f5f9; border-bottom: 1px solid #cbd5e1;">
            <th style="padding: 7px 8px; font-weight: 700; color: #334155; width: 96px;">Model</th>
            <th style="padding: 7px 6px; text-align: center; font-weight: 700; color: #334155; width: 48px;">Kiểm</th>
            <th style="padding: 7px 6px; text-align: center; font-weight: 700; color: #059669; width: 44px;">Đạt</th>
            <th style="padding: 7px 6px; text-align: center; font-weight: 700; color: #dc2626; width: 44px;">Lỗi</th>
            <th style="padding: 7px 6px; text-align: center; font-weight: 700; color: #334155; width: 56px;">Tỷ lệ</th>
            <th style="padding: 7px 8px; font-weight: 700; color: #334155;">Top lỗi phát hiện</th>
          </tr>
        </thead>
        <tbody>
          ${modelRowsHtml}
        </tbody>
      </table>
    </div>
  `;
};

// HELPER TO RENDER CONSOLIDATED COLOR CHANGE SECTION IN EMAILS
const renderColorChangeHtmlSection = (colorChanges: any[], titleText: string) => {
  if (!colorChanges || colorChanges.length === 0) {
    return '';
  }

  // Group by model + oldColor + newColor
  const groupedMap = new Map<string, {
    model: string;
    oldColor: string;
    newColor: string;
    count: number;
    serials: string[];
    date: string;
  }>();

  colorChanges.forEach(item => {
    const model = (item.model || 'Dòng xe khác').trim();
    const oldColor = (item.oldColor || 'Màu cũ').trim();
    const newColor = (item.newColor || 'Màu mới').trim();
    const key = `${model}___${oldColor}___${newColor}`;
    
    if (!groupedMap.has(key)) {
      groupedMap.set(key, {
        model,
        oldColor,
        newColor,
        count: 0,
        serials: [],
        date: item.date || ''
      });
    }
    const group = groupedMap.get(key)!;
    group.count++;
    if (item.serialNo) {
      group.serials.push(item.serialNo.trim());
    }
  });

  const groupList = Array.from(groupedMap.values());
  const totalCount = groupList.reduce((acc, curr) => acc + curr.count, 0);

  const summaryBullets = groupList.map(g => 
    `<strong>${g.count} xe ${g.model}</strong> (${g.oldColor} ➔ ${g.newColor})`
  );

  const rowsHtml = groupList.map((g, idx) => {
    return `
      <tr style="border-bottom: 1px solid #e9d5ff; font-size: 12px; background-color: #ffffff;">
        <td style="padding: 10px 8px; font-weight: bold; color: #6b21a8; font-family: monospace; text-align: center; width: 8%; min-width: 40px;">${idx + 1}</td>
        <td style="padding: 10px 8px; font-weight: 800; color: #1e1b4b; width: 36%; min-width: 140px;">
          <span style="display: inline-block; padding: 2px 10px; background-color: #f3e8ff; border-radius: 4px; border-left: 3px solid #9333ea;">
            ${g.model}
          </span>
        </td>
        <td style="padding: 10px 8px; width: 36%; min-width: 160px;">
          <span style="background-color: #fee2e2; color: #991b1b; padding: 3px 8px; border-radius: 4px; font-weight: 700; font-size: 11.5px;">${g.oldColor}</span>
          <span style="color: #9333ea; font-weight: 900; margin: 0 6px;">➔</span>
          <span style="background-color: #e0f2fe; color: #0369a1; padding: 3px 8px; border-radius: 4px; font-weight: 700; font-size: 11.5px;">${g.newColor}</span>
        </td>
        <td style="padding: 10px 8px; text-align: center; font-weight: 900; color: #7e22ce; width: 20%; min-width: 80px; font-size: 13px;">
          ${g.count} xe
        </td>
      </tr>
    `;
  }).join('');

  return `
    <!-- COLOR CHANGE SECTION -->
    <div style="margin-top: 20px; margin-bottom: 25px; border: 1px solid #c084fc; border-radius: 10px; overflow: hidden; background-color: #ffffff; box-shadow: 0 4px 10px rgba(168, 85, 247, 0.08); font-family: system-ui, -apple-system, sans-serif;">
      <div style="background-image: linear-gradient(135deg, #9333ea 0%, #6b21a8 100%); padding: 12px 18px; color: #ffffff; display: flex; align-items: center; justify-content: space-between;">
        <strong style="font-size: 13px; text-transform: uppercase; letter-spacing: 0.02em; display: flex; align-items: center; gap: 6px;">
          🎨 ${titleText}
        </strong>
        <span style="font-size: 11px; background-color: rgba(255,255,255,0.25); padding: 3px 10px; border-radius: 20px; font-weight: 800;">
          Tổng: ${totalCount} xe đổi màu
        </span>
      </div>

      <div style="padding: 14px;">
        <div style="margin-bottom: 10px; font-size: 12px; color: #6b21a8; font-weight: 600;">
          ✦ Tóm lược: ${summaryBullets.join('; ')}
        </div>

        <div style="width: 100%; overflow-x: auto;">
          <table class="responsive-table" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; border-collapse: collapse; font-size: 12px; text-align: left;">
            <thead>
              <tr style="background-color: #f3e8ff; border-bottom: 2px solid #d8b4fe; color: #581c87; font-weight: 800; font-size: 10.5px; text-transform: uppercase;">
                <th style="padding: 8px; width: 8%; text-align: center;">STT</th>
                <th style="padding: 8px; width: 36%;">Dòng xe (Model)</th>
                <th style="padding: 8px; width: 36%;">Quy cách đổi màu</th>
                <th style="padding: 8px; width: 20%; text-align: center;">Số lượng xe</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
};

// HELPER TO RENDER ULTRA-CONCISE EXECUTIVE KPI SUMMARY FOR EMAILS (MINIMAL SCREEN HEIGHT)
const renderExecutiveSummary = (config: {
  dateStr?: string;
  todayCount?: number;
  todayDoneCount?: number;
  tomorrowCount?: number;
  tomorrowStr?: string;
  oqcList?: any[];
  colorChangesCount?: number;
}) => {
  let oqcTotal = 0;
  let oqcPassed = 0;
  let oqcFailed = 0;
  let oqcYield = "100.0";
  if (config.oqcList && config.oqcList.length > 0) {
    oqcTotal = config.oqcList.length;
    oqcPassed = config.oqcList.filter(rec => {
      if (rec.status === 'Đạt') return true;
      if (rec.status === 'Lỗi') return false;
      const details = rec.defectDetail ? rec.defectDetail.trim().toLowerCase() : '';
      return !details || details === 'không' || details === 'sạch không lỗi' || details === 'ok' || details === 'pass';
    }).length;
    oqcFailed = oqcTotal - oqcPassed;
    oqcYield = ((oqcPassed / oqcTotal) * 100).toFixed(1);
  }

  return `
    <!-- ULTRA-COMPACT KPI SUMMARY BAR -->
    <div style="margin: 0 0 10px 0; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px 10px;">
      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; border-collapse: separate; border-spacing: 6px 0;">
        <tr>
          ${config.todayCount !== undefined ? `
          <td style="background-color: #ffffff; border: 1px solid #bae6fd; border-radius: 6px; padding: 6px 8px; text-align: left; vertical-align: middle;">
            <div style="font-size: 9.5px; font-weight: 700; color: #0284c7; text-transform: uppercase;">📅 Hôm nay ${config.dateStr ? `(${config.dateStr})` : ''}</div>
            <div style="font-size: 13px; font-weight: 800; color: #0f172a; margin-top: 1px;">
              ${config.todayCount} việc <span style="font-size: 10.5px; color: #16a34a; font-weight: 700;">(✓ ${config.todayDoneCount !== undefined ? config.todayDoneCount : config.todayCount} Đạt)</span>
            </div>
          </td>` : ''}

          ${config.tomorrowCount !== undefined ? `
          <td style="background-color: #ffffff; border: 1px solid #fecdd3; border-radius: 6px; padding: 6px 8px; text-align: left; vertical-align: middle;">
            <div style="font-size: 9.5px; font-weight: 700; color: #e11d48; text-transform: uppercase;">🎯 Ngày mai ${config.tomorrowStr ? `(${config.tomorrowStr})` : ''}</div>
            <div style="font-size: 13px; font-weight: 800; color: #0f172a; margin-top: 1px;">
              ${config.tomorrowCount} kế hoạch
            </div>
          </td>` : ''}

          ${oqcTotal > 0 ? `
          <td style="background-color: #ffffff; border: 1px solid #bbf7d0; border-radius: 6px; padding: 6px 8px; text-align: left; vertical-align: middle;">
            <div style="font-size: 9.5px; font-weight: 700; color: #15803d; text-transform: uppercase;">🏍️ OQC Xuất xưởng</div>
            <div style="font-size: 13px; font-weight: 800; color: ${Number(oqcYield) >= 95 ? '#15803d' : '#d97706'}; margin-top: 1px;">
              ${oqcYield}% <span style="font-size: 10px; color: #64748b; font-weight: 600;">(${oqcPassed}/${oqcTotal} xe)</span>
            </div>
          </td>` : ''}
        </tr>
      </table>
    </div>
  `;
};

// Helper render compact row for Daily Report emails (no horizontal overflow, clean typography)
const renderCompactDailyLogRows = (logs: any[], includeProgressCol: boolean) => {
  const colSpan = includeProgressCol ? 5 : 4;
  if (!logs || logs.length === 0) {
    return `<tr><td colspan="${colSpan}" style="padding: 14px; text-align: center; color: #94a3b8; font-style: italic; font-size: 12px;">Không có hoạt động ghi nhận</td></tr>`;
  }
  return logs
    .map((log, idx) => {
      const contentHtml = (log.content || '').replace(/\n/g, '<br/>');
      const category = (log.category || '').trim();
      const rawNote = (log.note || '').trim();
      const hasNote = Boolean(rawNote && rawNote !== '-' && rawNote !== '—');
      const pctRaw = String(log.statusPercent || '100%').trim();
      const pctNum = parseInt(pctRaw.replace('%', ''), 10);
      const pctStyle =
        pctNum >= 100
          ? 'background-color: #dcfce7; color: #166534;'
          : pctNum > 0
            ? 'background-color: #fef3c7; color: #92400e;'
            : 'background-color: #f1f5f9; color: #475569;';
      const subParts: string[] = [];
      if (category) subParts.push(`<span>${category}</span>`);
      if (hasNote) subParts.push(`<span style="color: #2563eb;">${rawNote.replace(/\n/g, ' • ')}</span>`);
      const targetStr = `${log.target || '1'} / ${log.unit || 'Lượt'}`;
      const shortPerson = getLastName(log.assignee) || '—';

      return `
      <tr style="border-bottom: 1px solid #e2e8f0; background-color: #ffffff;">
        <td data-label="STT" style="padding: 7px 6px; text-align: center; color: #64748b; font-weight: 600; width: 32px; vertical-align: top;">${idx + 1}</td>
        <td data-label="Nội dung" style="padding: 7px 8px; color: #0f172a; line-height: 1.4; vertical-align: top; word-wrap: break-word;">
          <div style="font-weight: 700; color: #0f172a;">${contentHtml}</div>
          ${subParts.length > 0 ? `<div style="font-size: 11px; color: #64748b; margin-top: 2px;">${subParts.join(' &nbsp;•&nbsp; ')}</div>` : ''}
        </td>
        <td data-label="${includeProgressCol ? 'Chỉ tiêu' : 'Dự kiến'}" style="padding: 7px 8px; text-align: center; color: #334155; white-space: nowrap; vertical-align: top;">${targetStr}</td>
        ${
          includeProgressCol
            ? `<td data-label="Đạt" style="padding: 7px 8px; text-align: center; vertical-align: top;">
                <span style="display: inline-block; padding: 2px 7px; border-radius: 999px; font-weight: 800; font-size: 11px; ${pctStyle}">${pctRaw}</span>
              </td>`
            : ''
        }
        <td data-label="Phụ trách" style="padding: 7px 8px; text-align: center; font-weight: 700; color: #334155; white-space: nowrap; vertical-align: top;">${shortPerson}</td>
      </tr>
    `;
    })
    .join('');
};

const COMPACT_EMAIL_RESPONSIVE_CSS = `
  <style>
    @media only screen and (max-width: 640px) {
      .email-wrapper { padding: 8px !important; }
      .email-container { width: 100% !important; max-width: 100% !important; border-radius: 8px !important; }
      .email-body { padding: 12px !important; }
      .responsive-table, .responsive-table thead, .responsive-table tbody, .responsive-table tr, .responsive-table td {
        display: block !important;
        width: 100% !important;
        box-sizing: border-box !important;
      }
      .responsive-table thead { display: none !important; }
      .responsive-table tr {
        margin-bottom: 8px !important;
        border: 1px solid #cbd5e1 !important;
        border-radius: 8px !important;
        padding: 8px 10px !important;
        background-color: #ffffff !important;
      }
      .responsive-table td {
        padding: 3px 0 !important;
        border-bottom: none !important;
        text-align: left !important;
        white-space: normal !important;
      }
      .responsive-table td::before {
        content: attr(data-label) ": ";
        font-weight: 700;
        color: #64748b;
        font-size: 11px;
        margin-right: 4px;
      }
    }
  </style>
`;

// Generate Template layouts (Bản gọn gàng — không 3 thẻ thống kê, không tràn ngang)
export const generateDailyLogEmailTemplate = (
  logs: any[],
  dateStr: string,
  senderName: string,
  oqcRecords?: any[],
  colorChanges?: any[],
  includeOqc: boolean = true
) => {
  const rows = renderCompactDailyLogRows(logs, true);
  const showOqc = includeOqc && oqcRecords !== undefined;

  return `
    <div class="email-wrapper" style="background-color: #f8fafc; padding: 12px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;">
      ${COMPACT_EMAIL_RESPONSIVE_CSS}
      <div class="email-container" style="max-width: 760px; margin: 0 auto; background-color: #ffffff; border: 1px solid #cbd5e1; border-radius: 10px; overflow: hidden;">

        <!-- Header gọn chuẩn thương hiệu DKBike -->
        <div style="border-top: 4px solid #2563eb; padding: 14px 20px 12px 20px; border-bottom: 1px solid #e2e8f0; background-color: #ffffff;">
          <div style="font-size: 11px; font-weight: 700; color: #2563eb; text-transform: uppercase; letter-spacing: 0.04em;">
            CÔNG TY TNHH XE ĐIỆN DK VIỆT NHẬT — DKBike
          </div>
          <div style="font-size: 17px; font-weight: 800; color: #0f172a; margin-top: 2px; line-height: 1.3;">
            BÁO CÁO CÔNG VIỆC NGÀY ${dateStr}
          </div>
          <div style="font-size: 12px; color: #64748b; margin-top: 3px;">
            Phòng Quản lý chất lượng (QLCL / DK QMS) &nbsp;•&nbsp; Người lập: <strong style="color: #334155;">${senderName}</strong>
          </div>
        </div>

        <!-- Body -->
        <div class="email-body" style="padding: 14px 20px 16px 20px;">

          <!-- 1. Kết quả công việc trong ngày -->
          <div style="margin-bottom: 16px;">
            <div style="font-size: 12.5px; font-weight: 800; color: #0f172a; text-transform: uppercase; padding-left: 8px; border-left: 3px solid #2563eb; margin-bottom: 8px;">
              1. Kết quả công việc ngày ${dateStr}
            </div>
            <table class="responsive-table" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; border-collapse: collapse; font-size: 12px; border: 1px solid #cbd5e1; text-align: left;">
              <thead>
                <tr style="background-color: #f1f5f9; border-bottom: 1px solid #cbd5e1;">
                  <th style="padding: 7px 6px; text-align: center; font-weight: 700; color: #334155; width: 32px;">#</th>
                  <th style="padding: 7px 8px; font-weight: 700; color: #334155;">Nội dung công việc</th>
                  <th style="padding: 7px 8px; text-align: center; font-weight: 700; color: #334155; width: 84px;">Chỉ tiêu</th>
                  <th style="padding: 7px 8px; text-align: center; font-weight: 700; color: #334155; width: 68px;">Đạt</th>
                  <th style="padding: 7px 8px; text-align: center; font-weight: 700; color: #334155; width: 68px;">Phụ trách</th>
                </tr>
              </thead>
              <tbody>
                ${rows}
              </tbody>
            </table>
          </div>

          <!-- 2. Nghiệm thu OQC xuất xưởng (ẩn/hiện theo tùy chọn) -->
          ${showOqc ? renderOqcHtmlSection(oqcRecords || [], `2. Nghiệm thu OQC xuất xưởng (${dateStr})`) : ''}

          <!-- Đổi màu xe (nếu có) -->
          ${colorChanges && colorChanges.length > 0 ? renderColorChangeHtmlSection(colorChanges, `Danh sách xe thành phẩm KCS đổi màu (${dateStr})`) : ''}

        </div>

        <!-- Footer 1 dòng sạch sẽ -->
        <div style="background-color: #f8fafc; border-top: 1px solid #e2e8f0; padding: 10px 20px; text-align: center; font-size: 11px; color: #64748b;">
          <strong>Công ty TNHH Xe điện DK Việt Nhật — DKBike</strong> (<em>Xe cho cả gia đình</em>) &nbsp;•&nbsp; Phòng Quản lý chất lượng (QLCL / DK QMS)
        </div>
      </div>
    </div>
  `;
};

export const generateCapaEmailTemplate = (capa: any, senderName: string) => {
  return `
    <div class="email-wrapper" style="background-color: #f8fafc; padding: 30px; font-family: system-ui, -apple-system, sans-serif;">
      
      <style>
        /* Modern high-quality responsive email layout */
        @media only screen and (max-width: 768px) {
          .email-wrapper {
            padding: 10px !important;
          }
          .email-container {
            width: 100% !important;
            max-width: 100% !important;
            border-radius: 8px !important;
          }
          .email-header {
            padding: 24px 15px !important;
          }
          .email-header h2 {
            font-size: 18px !important;
          }
          .email-body {
            padding: 16px 12px !important;
          }
          
          /* Transform tables to clean touch-focused mobile cards */
          .responsive-table {
            display: block !important;
            width: 100% !important;
          }
          .responsive-table thead {
            display: none !important;
          }
          .responsive-table tbody {
            display: block !important;
            width: 100% !important;
          }
          .responsive-table tr {
            display: block !important;
            width: 100% !important;
            margin-bottom: 16px !important;
            border: 1px solid #cbd5e1 !important;
            border-radius: 10px !important;
            padding: 12px 14px !important;
            background-color: #ffffff !important;
            box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04) !important;
            box-sizing: border-box !important;
          }
          .responsive-table td {
            display: block !important;
            width: 100% !important;
            padding: 5px 0 !important;
            border-bottom: 1px dotted #f1f5f9 !important;
            text-align: left !important;
            font-size: 13px !important;
            box-sizing: border-box !important;
          }
          .responsive-table td:last-child {
            border-bottom: none !important;
          }
          
          /* Dynamic label display */
          .responsive-table td::before {
            content: attr(data-label) ": ";
            display: inline-block;
            width: 95px;
            font-weight: 800;
            color: #64748b;
            font-size: 10px;
            text-transform: uppercase;
            background-color: #f1f5f9;
            padding: 2px 6px;
            border-radius: 4px;
            margin-right: 10px;
            text-align: center;
          }
          
          /* Summary cards stackable row */
          .metrics-table, .metrics-table tr, .metrics-table td {
            display: block !important;
            width: 100% !important;
            box-sizing: border-box !important;
          }
          .metrics-table td {
            padding: 6px 10px !important;
            border-bottom: 1px solid #e0f2fe !important;
            text-align: left !important;
          }
          .metrics-table td:last-child {
            border-bottom: none !important;
          }
          
          /* CAPA tabular stack */
          .capa-details-table, .capa-details-table tr, .capa-details-table td {
            display: block !important;
            width: 100% !important;
            box-sizing: border-box !important;
          }
          .capa-details-table tr {
            border-bottom: 1px solid #f1f5f9 !important;
            padding: 8px 0 !important;
          }
          .capa-details-table td {
            padding: 4px 0 !important;
          }
          .capa-details-table td:first-child {
            font-weight: 850 !important;
            color: #475569 !important;
            font-size: 11px !important;
            text-transform: uppercase !important;
          }
        }
      </style>

      <div class="email-container" style="max-width: 700px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05); border: 1px solid #e2e8f0; overflow: hidden;">
        
        <!-- Header -->
        <div class="email-header" style="background-image: linear-gradient(135deg, #dc2626 0%, #7f1d1d 100%); padding: 30px; text-align: center; color: #ffffff;">
          <h2 style="margin: 0; font-size: 22px; font-weight: 800; letter-spacing: -0.025em; text-transform: uppercase;">
             🔥 CẢNH BÁO HÀNH ĐỘNG KHẮC PHỤC - CAPA
          </h2>
          <p style="margin: 10px 0 0 0; font-size: 14px; opacity: 0.9;">
            Mã yêu cầu: <strong style="color: #fca5a5;">${capa.id || 'CAPA-NEW'}</strong>
          </p>
        </div>

        <!-- Body -->
        <div class="email-body" style="padding: 24px; font-size: 14px; line-height: 1.6; color: #334155;">
          <div style="padding-bottom: 15px; border-bottom: 2px solid #f1f5f9; margin-bottom: 20px;">
            <p style="margin: 0 0 8px 0;"><strong>Kính gửi các bộ phận liên quan,</strong></p>
            <p style="margin: 0;">Bộ phận Trực ban QMS phát hiện điểm không phù hợp và điều phối thực hiện hành động khắc phục phòng ngừa CAPA với các thông số sau:</p>
          </div>

          <table class="capa-details-table" style="width: 100%; font-size: 13px; text-align: left; border-collapse: collapse; margin-bottom: 20px;">
            <tr style="border-bottom: 1px solid #f1f5f9;">
              <td style="padding: 10px 0; font-weight: bold; color: #475569; width: 140px;">Hạng mục lỗi:</td>
              <td style="padding: 10px 0; color: #dc2626; font-weight: bold; font-size: 14px;">${capa.defectType || capa.title || 'Lỗi phát hiện'}</td>
            </tr>
            <tr style="border-bottom: 1px solid #f1f5f9;">
              <td style="padding: 10px 0; font-weight: bold; color: #475569;">Phân xưởng / Trực ca:</td>
              <td style="padding: 10px 0; color: #1e293b; font-weight: 600;">${capa.workshop || 'Xưởng lắp ráp'}</td>
            </tr>
            <tr style="border-bottom: 1px solid #f1f5f9;">
              <td style="padding: 10px 0; font-weight: bold; color: #475569;">Mô tả lỗi chi tiết:</td>
              <td style="padding: 10px 0; color: #334155;">${capa.description || 'Chưa ghi rõ'}</td>
            </tr>
            <tr style="border-bottom: 1px solid #f1f5f9;">
              <td style="padding: 10px 0; font-weight: bold; color: #475569;">Nguyên nhân gốc rễ:</td>
              <td style="padding: 10px 0; color: #475569; font-style: italic;">${capa.rootCause || 'Đang phân tích'}</td>
            </tr>
            <tr style="border-bottom: 1px solid #f1f5f9;">
              <td style="padding: 10px 0; font-weight: bold; color: #475569;">Hành động khắc phục:</td>
              <td style="padding: 10px 0; color: #1e293b; font-weight: bold;">${capa.correctiveAction || 'Cần bổ sung hành động ngay'}</td>
            </tr>
            <tr style="border-bottom: 1px solid #f1f5f9;">
              <td style="padding: 10px 0; font-weight: bold; color: #475569;">Người chịu trách nhiệm:</td>
              <td style="padding: 10px 0; color: #4f46e5; font-weight: bold;">${capa.owner || 'Bộ phận trưởng xưởng'}</td>
            </tr>
            <tr style="border-bottom: 1px solid #f1f5f9;">
              <td style="padding: 10px 0; font-weight: bold; color: #475569;">Hạn hoàn thành (Deadline):</td>
              <td style="padding: 10px 0; color: #d97706; font-weight: bold;">${capa.deadline || 'Báo cáo ngay trong ngày'}</td>
            </tr>
            <tr style="border-bottom: 1px solid #f1f5f9;">
              <td style="padding: 10px 0; font-weight: bold; color: #475569;">Trạng thái điều phối:</td>
              <td style="padding: 10px 0;">
                <span style="padding: 3px 8px; border-radius: 4px; font-weight: bold; font-size: 11px; ${
                  capa.status === 'Đóng' ? 'background-color: #ecfdf5; color: #047857;' :
                  capa.status === 'Theo dõi' ? 'background-color: #fef3c7; color: #d97706;' :
                  'background-color: #fee2e2; color: #dc2626;'
                }">${capa.status || 'Chờ duyệt xử lý'}</span>
              </td>
            </tr>
          </table>

          <div style="background-color: #fffbeb; border-left: 4px solid #f59e0b; padding: 15px; border-radius: 4px; margin-top: 15px; font-size: 13px;">
            <strong>⚠️ ĐỀ NGHỊ CHÚ Ý:</strong> Bộ phận điều phối chịu trách nhiệm hoàn thiện kế hoạch sửa chữa và gửi tài liệu báo cáo chất lượng đúng thời hạn yêu cầu để đảm bảo không tái lỗi trên dây chuyền hàng loạt.
          </div>
        </div>

        <!-- Footer -->
        <div style="background-color: #f1f5f9; padding: 15px; text-align: center; font-size: 11px; color: #94a3b8; border-top: 1px solid #e2e8f0;">
          <p style="margin: 0 0 5px 0;">Người điều phối cảnh báo: <strong>${senderName}</strong></p>
          <p style="margin: 0;">DKBIKE QMS CENTRAL ALERTS ENGINE</p>
        </div>
      </div>
    </div>
  `;
};

export const generateTodayAndTomorrowEmailTemplate = (
  todayLogs: any[], 
  tomorrowLogs: any[], 
  todayStr: string, 
  tomorrowStr: string, 
  senderName: string,
  oqcRecordsToday?: any[],
  oqcRecordsTomorrow?: any[],
  colorChangesToday?: any[],
  colorChangesTomorrow?: any[],
  includeOqc: boolean = true
) => {
  const todayRows = renderCompactDailyLogRows(todayLogs, true);
  const tomorrowRows = renderCompactDailyLogRows(tomorrowLogs, false);
  const showOqcToday = includeOqc && oqcRecordsToday !== undefined;
  const planSectionNo = showOqcToday ? 3 : 2;

  return `
    <div class="email-wrapper" style="background-color: #f8fafc; padding: 12px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;">
      ${COMPACT_EMAIL_RESPONSIVE_CSS}
      <div class="email-container" style="max-width: 760px; margin: 0 auto; background-color: #ffffff; border: 1px solid #cbd5e1; border-radius: 10px; overflow: hidden;">

        <!-- 1. Header gọn gàng chuẩn thương hiệu DKBike -->
        <div style="border-top: 4px solid #2563eb; padding: 14px 20px 12px 20px; border-bottom: 1px solid #e2e8f0; background-color: #ffffff;">
          <div style="font-size: 11px; font-weight: 700; color: #2563eb; text-transform: uppercase; letter-spacing: 0.04em;">
            CÔNG TY TNHH XE ĐIỆN DK VIỆT NHẬT — DKBike
          </div>
          <div style="font-size: 17px; font-weight: 800; color: #0f172a; margin-top: 2px; line-height: 1.3;">
            BÁO CÁO NGÀY ${todayStr} &amp; KẾ HOẠCH ${tomorrowStr}
          </div>
          <div style="font-size: 12px; color: #64748b; margin-top: 3px;">
            Phòng Quản lý chất lượng (QLCL / DK QMS) &nbsp;•&nbsp; Người lập: <strong style="color: #334155;">${senderName}</strong>
          </div>
        </div>

        <!-- Body (bỏ 3 thẻ thống kê trên cùng, vào thẳng bảng nội dung) -->
        <div class="email-body" style="padding: 14px 20px 16px 20px;">

          <!-- PHẦN 1: KẾT QUẢ CÔNG VIỆC HÔM NAY -->
          <div style="margin-bottom: 16px;">
            <div style="font-size: 12.5px; font-weight: 800; color: #0f172a; text-transform: uppercase; padding-left: 8px; border-left: 3px solid #2563eb; margin-bottom: 8px;">
              1. Kết quả công việc hôm nay (${todayStr})
            </div>
            <table class="responsive-table" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; border-collapse: collapse; font-size: 12px; border: 1px solid #cbd5e1; text-align: left;">
              <thead>
                <tr style="background-color: #f1f5f9; border-bottom: 1px solid #cbd5e1;">
                  <th style="padding: 7px 6px; text-align: center; font-weight: 700; color: #334155; width: 32px;">#</th>
                  <th style="padding: 7px 8px; font-weight: 700; color: #334155;">Nội dung công việc</th>
                  <th style="padding: 7px 8px; text-align: center; font-weight: 700; color: #334155; width: 84px;">Chỉ tiêu</th>
                  <th style="padding: 7px 8px; text-align: center; font-weight: 700; color: #334155; width: 68px;">Đạt</th>
                  <th style="padding: 7px 8px; text-align: center; font-weight: 700; color: #334155; width: 68px;">Phụ trách</th>
                </tr>
              </thead>
              <tbody>
                ${todayRows}
              </tbody>
            </table>
          </div>

          <!-- PHẦN 2: NGHIỆM THU OQC XUẤT XƯỞNG (ẨN/HIỆN THEO NÚT CHỨC NĂNG) -->
          ${showOqcToday ? renderOqcHtmlSection(oqcRecordsToday || [], `2. Nghiệm thu OQC xuất xưởng (${todayStr})`) : ''}

          <!-- Đổi màu xe hôm nay (nếu có) -->
          ${colorChangesToday && colorChangesToday.length > 0 ? renderColorChangeHtmlSection(colorChangesToday, `Danh sách xe thành phẩm KCS đổi màu (${todayStr})`) : ''}

          <!-- PHẦN 3 (HOẶC 2 KHI ẨN OQC): KẾ HOẠCH CÔNG VIỆC NGÀY MAI -->
          <div style="margin-bottom: 12px;">
            <div style="font-size: 12.5px; font-weight: 800; color: #0f172a; text-transform: uppercase; padding-left: 8px; border-left: 3px solid #e11d48; margin-bottom: 8px;">
              ${planSectionNo}. Kế hoạch công việc ngày mai (${tomorrowStr})
            </div>
            <table class="responsive-table" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; border-collapse: collapse; font-size: 12px; border: 1px solid #cbd5e1; text-align: left;">
              <thead>
                <tr style="background-color: #f1f5f9; border-bottom: 1px solid #cbd5e1;">
                  <th style="padding: 7px 6px; text-align: center; font-weight: 700; color: #334155; width: 32px;">#</th>
                  <th style="padding: 7px 8px; font-weight: 700; color: #334155;">Nội dung kế hoạch</th>
                  <th style="padding: 7px 8px; text-align: center; font-weight: 700; color: #334155; width: 88px;">Dự kiến</th>
                  <th style="padding: 7px 8px; text-align: center; font-weight: 700; color: #334155; width: 68px;">Phụ trách</th>
                </tr>
              </thead>
              <tbody>
                ${tomorrowRows}
              </tbody>
            </table>
          </div>

          <!-- OQC ngày mai (nếu có và đang bật hiện OQC) -->
          ${includeOqc && oqcRecordsTomorrow && oqcRecordsTomorrow.length > 0 ? renderOqcHtmlSection(oqcRecordsTomorrow, `Nghiệm thu OQC dự kiến (${tomorrowStr})`) : ''}

          <!-- Đổi màu xe ngày mai (nếu có) -->
          ${colorChangesTomorrow && colorChangesTomorrow.length > 0 ? renderColorChangeHtmlSection(colorChangesTomorrow, `Kế hoạch xe thành phẩm KCS đổi màu (${tomorrowStr})`) : ''}

        </div>

        <!-- Footer 1 dòng sạch sẽ -->
        <div style="background-color: #f8fafc; border-top: 1px solid #e2e8f0; padding: 10px 20px; text-align: center; font-size: 11px; color: #64748b;">
          <strong>Công ty TNHH Xe điện DK Việt Nhật — DKBike</strong> (<em>Xe cho cả gia đình</em>) &nbsp;•&nbsp; Phòng Quản lý chất lượng (QLCL / DK QMS)
        </div>

      </div>
    </div>
  `;
};
