import { describe, expect, it } from "vitest";
import { POST } from "../app/api/confirm/route";

function post(body: string): Request {
  return new Request("http://localhost/api/confirm", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
  });
}

const validRequest = {
  confirmed: true,
  subject: "DBMS",
  category: "attendance_issue",
  title: "Attendance discrepancy",
  description: "Please review my sample attendance.",
};

describe("POST /api/confirm", () => {
  it("creates a generated demo receipt only after explicit confirmation", async () => {
    const response = await POST(post(JSON.stringify(validRequest)));
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload).toMatchObject({
      success: true,
      message: expect.stringContaining("No real college system was changed"),
      ticket: {
        subject: "DBMS",
        category: "attendance_issue",
        status: "created",
        isDemo: true,
      },
    });
    expect(payload.ticket.id).toMatch(/^NOVA-DEMO-[0-9a-f-]{36}$/i);
    expect(Number.isNaN(Date.parse(payload.ticket.createdAt))).toBe(false);
  });

  it("rejects missing or false confirmation", async () => {
    const falseConfirmation = await POST(
      post(JSON.stringify({ ...validRequest, confirmed: false })),
    );
    expect(falseConfirmation.status).toBe(400);
    expect((await falseConfirmation.json()).error.code).toBe(
      "CONFIRMATION_REQUIRED",
    );

    const missingConfirmation = await POST(
      post(
        JSON.stringify({
          subject: validRequest.subject,
          category: validRequest.category,
          title: validRequest.title,
          description: validRequest.description,
        }),
      ),
    );
    expect(missingConfirmation.status).toBe(400);
  });

  it("rejects non-JSON confirmation requests", async () => {
    const response = await POST(
      new Request("http://localhost/api/confirm", {
        method: "POST",
        headers: { "content-type": "text/plain" },
        body: JSON.stringify(validRequest),
      }),
    );

    expect(response.status).toBe(415);
    expect((await response.json()).error.code).toBe("UNSUPPORTED_MEDIA_TYPE");
  });

  it("rejects unknown subjects and invalid fields", async () => {
    const unknownSubject = await POST(
      post(JSON.stringify({ ...validRequest, subject: "Unknown subject" })),
    );
    expect(unknownSubject.status).toBe(422);
    expect((await unknownSubject.json()).error.code).toBe("UNKNOWN_SUBJECT");

    const invalidFields = await POST(
      post(JSON.stringify({ ...validRequest, category: "other" })),
    );
    expect(invalidFields.status).toBe(400);
  });

  it("rejects malformed, oversized, and extra-property payloads", async () => {
    expect((await POST(post("{"))).status).toBe(400);

    const oversized = await POST(
      post(JSON.stringify({ ...validRequest, description: "x".repeat(20_000) })),
    );
    expect(oversized.status).toBe(413);

    const extraProperty = await POST(
      post(JSON.stringify({ ...validRequest, admin: true })),
    );
    expect(extraProperty.status).toBe(400);
  });
});
