export const DEMO_DATA_NOTICE =
  "Fictional sample data only. No real student records are used.";

export const demoAttendance = [
  { subject: "DBMS", percentage: 64 },
  { subject: "Data Structures", percentage: 78 },
  { subject: "Operating Systems", percentage: 82 },
] as const;

export type DemoAttendance = (typeof demoAttendance)[number];
