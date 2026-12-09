import type { SessionUser } from "./auth";
import {
  getComplaintsForAdmin,
  getComplaintsForStudent,
  getScheduleHighlights,
  getStudentAttendanceSummary,
  getTimetableSlots,
} from "./portal-data";
import type { ComplaintCategory, SupportedLanguage } from "./portal-schemas";

export type VoiceCommandAction =
  | { type: "navigate"; path: string; spokenText: string }
  | { type: "speak"; spokenText: string; navigateTo?: string }
  | { type: "read_page"; spokenText: string }
  | {
      type: "start_complaint_flow";
      initialCategory?: ComplaintCategory;
      spokenText: string;
    }
  | { type: "logout"; spokenText: string }
  | { type: "unknown"; spokenText: string };

const SUBJECT_ALIASES: Array<{ code: string; patterns: RegExp[] }> = [
  {
    code: "CS401",
    patterns: [/full\s*stack/i, /web\s*dev/i, /cs401/i, /फुल\s*स्टैक/i],
  },
  {
    code: "CS402",
    patterns: [/\bjava\b/i, /cs402/i, /जावा/i],
  },
  {
    code: "CS403",
    patterns: [/\bdbms\b/i, /database/i, /cs403/i, /डेटाबेस/i],
  },
  {
    code: "CS404",
    patterns: [/operating\s*system/i, /\bos\b/i, /cs404/i, /ऑपरेटिंग/i],
  },
  {
    code: "MA202",
    patterns: [/math/i, /mathematics/i, /ma202/i, /गणित/i],
  },
];

function detectCategoryFromTranscript(
  text: string,
): ComplaintCategory | undefined {
  if (/attendance|absent|present|अटेंडेंस|उपस्थिति/i.test(text)) {
    return "Attendance Issues";
  }
  if (/timetable|schedule|time\s*table|क्लास\s*टाइम/i.test(text)) {
    return "Timetable Issues";
  }
  if (/faculty|teacher|professor|शिक्षक/i.test(text)) {
    return "Faculty Issues";
  }
  if (/room|classroom|bench|projector|water|infra/i.test(text)) {
    return "Infrastructure Issues";
  }
  if (/lab|wifi|computer|login|technical|system|software/i.test(text)) {
    return "Technical Issues";
  }
  if (/exam|marks|grade|परीक्षा/i.test(text)) {
    return "Examination Issues";
  }
  if (/academic|syllabus|subject/i.test(text)) {
    return "Academic Issues";
  }
  return undefined;
}

export async function resolveVoiceCommand(
  transcript: string,
  user: SessionUser,
  language: SupportedLanguage = user.preferredLanguage,
): Promise<VoiceCommandAction> {
  const clean = transcript.trim();
  const isHindi = language === "hi-IN";

  if (!clean) {
    return {
      type: "unknown",
      spokenText: isHindi
        ? "कोई आवाज़ सुनाई नहीं दी। कृपया फिर से बोलें।"
        : "I did not catch that. Please try speaking your command again.",
    };
  }

  // 1. Logout
  if (
    /^(please\s+)?(log\s*out|sign\s*out)\b/i.test(clean) ||
    /लॉग\s*आउट|साइन\s*आउट/i.test(clean)
  ) {
    return {
      type: "logout",
      spokenText: isHindi
        ? "आपको लॉग आउट किया जा रहा है।"
        : "Logging you out of NOVA Campus.",
    };
  }

  // 2. Read current page
  if (
    /\bread\s+(this\s+)?page\b/i.test(clean) ||
    /पेज\s*पढ़|इस\s*पेज\s*को\s*पढ़/i.test(clean)
  ) {
    return {
      type: "read_page",
      spokenText: "",
    };
  }

  // 3. Voice-based complaint submission triggers
  if (
    /\b(file|submit|create|raise|register|log)\s+(a\s+)?complaint\b/i.test(
      clean,
    ) ||
    /\bi\s+have\s+an?\s+\w+\s+issue\b/i.test(clean) ||
    /शिकायत\s*(दर्ज|कर|लिख)/i.test(clean) ||
    /complaint\s*(darj|file)/i.test(clean)
  ) {
    const initialCategory = detectCategoryFromTranscript(clean);
    return {
      type: "start_complaint_flow",
      initialCategory,
      spokenText: isHindi
        ? "ठीक है, शिकायत दर्ज करने के लिए अपनी समस्या का शीर्षक बोलें या लिखें।"
        : initialCategory
          ? `Starting a ${initialCategory} complaint. Please speak or enter your complaint title.`
          : "Starting a new complaint. Please speak or enter your complaint title.",
    };
  }

  // 4. Complaint tracking & status queries
  if (
    /\b(track|status|pending|read)\b.*\bcomplaint/i.test(clean) ||
    /\bcomplaint\b.*\b(status|track|pending)/i.test(clean) ||
    /शिकायत.*(स्टेटस|स्थिति|ट्रैक|लंबित)/i.test(clean)
  ) {
    const complaints =
      user.role === "admin"
        ? await getComplaintsForAdmin()
        : await getComplaintsForStudent(user.id);

    if (complaints.length === 0) {
      return {
        type: "speak",
        navigateTo: "/complaints",
        spokenText: isHindi
          ? "आपकी कोई शिकायत दर्ज नहीं है।"
          : "You have no submitted complaints on record.",
      };
    }

    const wantPending = /pending|open|लंबित/i.test(clean);
    if (wantPending) {
      const pending = complaints.filter((c) =>
        ["Submitted", "Under Review", "In Progress"].includes(c.status),
      );
      return {
        type: "speak",
        navigateTo: "/complaints",
        spokenText: isHindi
          ? `आपकी ${pending.length} लंबित शिकायतें हैं।`
          : pending.length > 0
            ? `You have ${pending.length} pending complaint${pending.length === 1 ? "" : "s"}. Latest is ${pending[0].id}: ${pending[0].title}, currently ${pending[0].status}.`
            : "You have no pending complaints.",
      };
    }

    const latest = complaints[0];
    const spokenStatus =
      latest.status === "Resolved"
        ? "has been resolved"
        : `is currently ${latest.status}`;
    return {
      type: "speak",
      navigateTo: `/complaints/${latest.id}`,
      spokenText: isHindi
        ? `आपकी शिकायत ${latest.id} की स्थिति ${latest.status} है।`
        : `Your complaint ${latest.id} ${spokenStatus}.`,
    };
  }

  // 5. Attendance queries (must come before generic "go to attendance" if asking a question!)
  const isAttendanceQuestion =
    /\b(what|show|check|which|how\s+many|lowest|overall|need)\b.*\b(attendance|classes)\b/i.test(
      clean,
    ) ||
    /\battendance\b.*\b(lowest|percentage|need|how|what)\b/i.test(clean) ||
    /अटेंडेंस|उपस्थिति|कितनी\s*क्लास/i.test(clean);

  const matchedSubjectAlias = SUBJECT_ALIASES.find((item) =>
    item.patterns.some((pattern) => pattern.test(clean)),
  );

  if (isAttendanceQuestion || (matchedSubjectAlias && /attendance|अटेंडेंस/i.test(clean))) {
    const targetStudentId =
      user.role === "student" ? user.id : "user-demo-student";
    const summary = await getStudentAttendanceSummary(targetStudentId);

    if (/lowest|minimum|least|कम|सबसे\s*कम/i.test(clean)) {
      const low = summary.lowestSubject;
      if (!low) {
        return {
          type: "speak",
          navigateTo: "/attendance",
          spokenText: "No attendance sessions have been recorded yet.",
        };
      }
      const needText = low.isLowAttendance
        ? ` You need to attend ${low.classesNeededFor75} consecutive classes to reach 75 percent.`
        : "";
      return {
        type: "speak",
        navigateTo: "/attendance",
        spokenText: isHindi
          ? `आपकी सबसे कम उपस्थिति ${low.subjectName} में ${low.percentage} प्रतिशत है।`
          : `Your lowest attendance is in ${low.subjectName} at ${low.percentage} percent.${needText}`,
      };
    }

    if (/how\s+many\s+classes|need\s+to\s+attend|reach\s+75|कितनी\s*क्लास/i.test(clean)) {
      const lowSubjects = summary.subjects.filter((s) => s.isLowAttendance);
      if (lowSubjects.length === 0) {
        return {
          type: "speak",
          navigateTo: "/attendance",
          spokenText: isHindi
            ? "आपके सभी विषयों में उपस्थिति 75 प्रतिशत या उससे अधिक है।"
            : "All of your subjects are already at or above 75 percent attendance.",
        };
      }
      const details = lowSubjects
        .map(
          (s) =>
            `${s.subjectName} is at ${s.percentage} percent and needs ${s.classesNeededFor75} consecutive classes`,
        )
        .join("; ");
      return {
        type: "speak",
        navigateTo: "/attendance",
        spokenText: isHindi
          ? `${lowSubjects[0].subjectName} में 75 प्रतिशत तक पहुँचने के लिए आपको लगातार ${lowSubjects[0].classesNeededFor75} कक्षाएं लगानी होंगी।`
          : `To reach 75 percent: ${details}.`,
      };
    }

    if (matchedSubjectAlias) {
      const subjectStat = summary.subjects.find(
        (s) => s.subjectCode === matchedSubjectAlias.code,
      );
      if (subjectStat) {
        const extra = subjectStat.isLowAttendance
          ? ` Attend ${subjectStat.classesNeededFor75} more consecutive classes to reach 75 percent.`
          : "";
        return {
          type: "speak",
          navigateTo: "/attendance",
          spokenText: isHindi
            ? `${subjectStat.subjectName} में आपकी उपस्थिति ${subjectStat.percentage} प्रतिशत है (${subjectStat.presentCount} में से ${subjectStat.totalCount})।`
            : `Your ${subjectStat.subjectName} attendance is ${subjectStat.percentage} percent (${subjectStat.presentCount} out of ${subjectStat.totalCount} classes).${extra}`,
        };
      }
    }

    return {
      type: "speak",
      navigateTo: "/attendance",
      spokenText: isHindi
        ? `आपकी कुल उपस्थिति ${summary.overall.percentage} प्रतिशत है (${summary.overall.totalCount} में से ${summary.overall.presentCount} कक्षाएं)।`
        : `Your overall attendance is ${summary.overall.percentage} percent (${summary.overall.presentCount} out of ${summary.overall.totalCount} classes).`,
    };
  }

  // 6. Schedule queries
  if (
    /\b(classes\s+today|today'?s?\s+(classes|schedule|timetable)|next\s+class|tomorrow'?s?\s+schedule)\b/i.test(
      clean,
    ) ||
    /आज\s*(की|का)\s*(क्लास|शेड्यूल|टाइमटेबल)|अगली\s*क्लास|कल\s*(की|का)\s*(क्लास|शेड्यूल)/i.test(
      clean,
    )
  ) {
    const slots = await getTimetableSlots(user.profile?.section);
    const highlights = getScheduleHighlights(slots);

    if (/next\s+class|अगली\s*क्लास/i.test(clean)) {
      if (!highlights.nextClass) {
        return {
          type: "speak",
          navigateTo: "/schedule",
          spokenText: "No upcoming classes were found on your timetable.",
        };
      }
      const next = highlights.nextClass;
      return {
        type: "speak",
        navigateTo: "/schedule",
        spokenText: isHindi
          ? `आपकी अगली क्लास ${next.subjectName} है, ${next.dayOfWeek} को ${next.displayTime}, ${next.classroom} में।`
          : `Your next class is ${next.subjectName} on ${next.dayOfWeek} from ${next.displayTime} in ${next.classroom}.`,
      };
    }

    if (/tomorrow|कल/i.test(clean)) {
      if (highlights.tomorrowClasses.length === 0) {
        return {
          type: "speak",
          navigateTo: "/schedule",
          spokenText: isHindi
            ? `कल (${highlights.tomorrowName}) आपकी कोई क्लास नहीं है।`
            : `You have no classes scheduled for tomorrow, ${highlights.tomorrowName}.`,
        };
      }
      const summaryText = highlights.tomorrowClasses
        .map((c) => `${c.subjectName} at ${c.displayTime} in ${c.classroom}`)
        .join(", and ");
      return {
        type: "speak",
        navigateTo: "/schedule",
        spokenText: isHindi
          ? `कल ${highlights.tomorrowName} को आपकी ${highlights.tomorrowClasses.length} कक्षाएं हैं: ${summaryText}।`
          : `Tomorrow, ${highlights.tomorrowName}, you have: ${summaryText}.`,
      };
    }

    if (highlights.todayClasses.length === 0) {
      return {
        type: "speak",
        navigateTo: "/schedule",
        spokenText: isHindi
          ? `आज (${highlights.todayName}) आपकी कोई क्लास नहीं है।`
          : `You have no classes scheduled today, ${highlights.todayName}.`,
      };
    }

    const todaySummary = highlights.todayClasses
      .map((c) => `${c.subjectName} at ${c.displayTime} in ${c.classroom}`)
      .join(", and ");
    return {
      type: "speak",
      navigateTo: "/schedule",
      spokenText: isHindi
        ? `आज ${highlights.todayName} को आपकी कक्षाएं हैं: ${todaySummary}।`
        : `Today, ${highlights.todayName}, your classes are: ${todaySummary}.`,
    };
  }

  // 7. Navigation commands
  const navTargets: Array<{ pattern: RegExp; path: string; labelEn: string; labelHi: string }> = [
    {
      pattern: /\b(go\s+back\s+to\s+home|open\s+home|home\s+page)\b|होम\s*पेज/i,
      path: "/",
      labelEn: "home",
      labelHi: "होम पेज",
    },
    {
      pattern: /\b(dashboard)\b|डैशबोर्ड/i,
      path: "/dashboard",
      labelEn: "dashboard",
      labelHi: "डैशबोर्ड",
    },
    {
      pattern: /\b(attendance)\b|अटेंडेंस|उपस्थिति/i,
      path: "/attendance",
      labelEn: "attendance",
      labelHi: "अटेंडेंस",
    },
    {
      pattern: /\b(timetable|schedule|calendar)\b|टाइमटेबल|शेड्यूल/i,
      path: "/schedule",
      labelEn: "class schedule",
      labelHi: "क्लास शेड्यूल",
    },
    {
      pattern: /\b(subjects?|courses?)\b|विषय|सब्जेक्ट/i,
      path: "/subjects",
      labelEn: "subjects",
      labelHi: "विषय सूची",
    },
    {
      pattern: /\b(tracking)\b/i,
      path: "/complaints/tracking",
      labelEn: "complaint tracking",
      labelHi: "शिकायत ट्रैकिंग",
    },
    {
      pattern: /\b(complaints?|grievance)\b|शिकायत/i,
      path: "/complaints",
      labelEn: "complaints",
      labelHi: "शिकायतें",
    },
    {
      pattern: /\b(profile)\b|प्रोफ़ाइल|प्रोफाइल/i,
      path: "/profile",
      labelEn: "profile",
      labelHi: "प्रोफ़ाइल",
    },
    {
      pattern: /\b(notifications?|alerts?)\b|नोटिफिकेशन|सूचना/i,
      path: "/notifications",
      labelEn: "notifications",
      labelHi: "सूचनाएं",
    },
    {
      pattern: /\b(settings?|language)\b|सेटिंग्स|भाषा/i,
      path: "/settings",
      labelEn: "settings",
      labelHi: "सेटिंग्स",
    },
    {
      pattern: /\b(admin)\b|एडमिन/i,
      path: "/admin",
      labelEn: "admin dashboard",
      labelHi: "एडमिन डैशबोर्ड",
    },
  ];

  for (const target of navTargets) {
    if (target.pattern.test(clean)) {
      if (target.path === "/admin" && user.role === "student") {
        return {
          type: "speak",
          spokenText: isHindi
            ? "एडमिन डैशबोर्ड केवल एडमिन और फैकल्टी के लिए है।"
            : "The admin dashboard is restricted to faculty and administrators.",
        };
      }
      return {
        type: "navigate",
        path: target.path,
        spokenText: isHindi
          ? `${target.labelHi} खोला जा रहा है।`
          : `Opening ${target.labelEn}.`,
      };
    }
  }

  return {
    type: "unknown",
    spokenText: isHindi
      ? "माफ़ कीजिए, यह कमांड समझ नहीं आया। आप 'डैशबोर्ड खोलो', 'मेरी अटेंडेंस क्या है', 'आज की क्लास क्या है', या 'शिकायत दर्ज करो' बोल सकते हैं।"
      : "Sorry, I did not recognize that command. Try saying 'Open dashboard', 'What is my attendance?', 'What are my classes today?', or 'File a complaint'.",
  };
}
