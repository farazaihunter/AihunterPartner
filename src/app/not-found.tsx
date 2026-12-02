import { ButtonLink, Logo } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
      <Logo />
      <h1 className="text-2xl font-semibold text-navy-950">Page not found</h1>
      <p className="text-sm text-slate-500">The page doesn&apos;t exist or you don&apos;t have access to it.</p>
      <ButtonLink href="/dashboard">Back to dashboard</ButtonLink>
    </div>
  );
}
