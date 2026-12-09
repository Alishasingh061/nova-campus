import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  getComplaintsForAdmin,
  getComplaintsForStudent,
  getScheduleHighlights,
  getStudentAttendanceSummary,
  getTimetableSlots,
} = vi.hoisted(() => ({
  getComplaintsForAdmin: vi.fn(),
  getComplaintsForStudent: vi.fn(),
  getScheduleHighlights: vi.fn(),
  getStudentAttendanceSummary: vi.fn(),
  getTimetableSlots: vi.fn(),
}));

vi.mock("../lib/portal-data", () => ({
  getComplaintsForAdmin,
  getComplaintsForStudent,
  getScheduleHighlights,
  getStudentAttendanceSummary,
  getTimetableSlots,
}));

import type { SessionUser } from "../lib/auth";
import { resolveVoiceCommand } from "../lib/voice-commands";

const user: SessionUser = {
  id: "voice-test-student",
  email: "voice-test@nova.edu",
  fullName: "Voice Test",
  role: "student",
  isDemo: true,
  preferredLanguage: "en-IN",
  voiceEnabled: true,
  profile: {
    rollNumber: "TEST-001",
    program: "B.Tech",
    semester: 4,
    section: "CSE-A",
    phone: null,
    advisorName: null,
    guardianName: null,
  },
};

describe("resolveVoiceCommand", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getComplaintsForStudent.mockResolvedValue([
      { id: "CMP-42", title: "Timetable issue", status: "Under Review" },
    ]);
    getComplaintsForAdmin.mockResolvedValue([]);
    getStudentAttendanceSummary.mockResolvedValue({
      overall: { percentage: 80, presentCount: 8, totalCount: 10 },
      subjects: [],
      lowestSubject: null,
    });
    getTimetableSlots.mockResolvedValue([]);
    getScheduleHighlights.mockReturnValue({
      nextClass: {
        subjectName: "Database Systems",
        dayOfWeek: "Wednesday",
        displayTime: "10:00 AM",
        classroom: "Room A-104",
      },
      todayClasses: [],
      todayName: "Wednesday",
      tomorrowClasses: [],
      tomorrowName: "Thursday",
    });
  });

  it.each([
    ["Open dashboard.", "/dashboard"],
    ["Open timetable.", "/schedule"],
    ["Show my subjects.", "/subjects"],
    ["Open complaints.", "/complaints"],
  ])("navigates for %s", async (transcript, path) => {
    await expect(resolveVoiceCommand(transcript, user)).resolves.toMatchObject({
      type: "navigate",
      path,
    });
  });

  it.each(["Show my attendance.", "What is my attendance?"])(
    "answers attendance queries such as %s",
    async (transcript) => {
      await expect(resolveVoiceCommand(transcript, user)).resolves.toMatchObject({
        type: "speak",
        navigateTo: "/attendance",
      });
    },
  );

  it("opens the latest complaint for a tracking request", async () => {
    await expect(resolveVoiceCommand("Track my complaint.", user)).resolves.toMatchObject({
      type: "speak",
      navigateTo: "/complaints/CMP-42",
    });
  });

  it("answers next-class questions using the timetable", async () => {
    await expect(resolveVoiceCommand("What is my next class?", user)).resolves.toMatchObject({
      type: "speak",
      navigateTo: "/schedule",
      spokenText: expect.stringContaining("Database Systems"),
    });
  });
});
