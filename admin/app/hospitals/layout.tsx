import { AdminGate } from "@/components/AdminGate";

export const instant = false;

export default function HospitalsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AdminGate>{children}</AdminGate>;
}
