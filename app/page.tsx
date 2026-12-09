import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "../lib/auth";

export const metadata: Metadata = { title: "Campus Assistant" };

export default async function Home() {
  const user = await getSessionUser();
  if (user) {
    redirect(user.role === "admin" ? "/admin" : "/dashboard");
  }
  redirect("/login");
}
