import Link from "next/link";
import { ArrowRight, BadgeCheck, Ban, Layers, MessagesSquare, ShieldCheck, Sparkles, Users } from "lucide-react";
import { auth } from "@/auth";
import { GROUPS, groupRangeLabel } from "@/lib/groups";
import { ButtonLink, Card, Logo } from "@/components/ui";

export const dynamic = "force-dynamic";

const criteria = [
  { title: "4,000+ followers", text: "More than 4,000 followers on X." },
  { title: "1+ year on X", text: "Your account is at least one year old." },
  { title: "10,000+ average views", text: "Average views of your latest 5 posts above 10,000." },
  { title: "Public account", text: "Your posts are public, not protected." },
  { title: "Authentic", text: "No signs of follow-farming, bots or bought audiences." },
];

const features = [
  { icon: BadgeCheck, title: "Automatic verification", text: "We read your public X metrics through the official API and check them against the criteria. Edge cases go to a human admin." },
  { icon: Layers, title: "Grouped by audience", text: "You join one of four groups by follower count and move up automatically as you grow." },
  { icon: MessagesSquare, title: "Real community", text: "Private group spaces with discussions, introductions, a member directory and a shared discovery feed." },
];

export default async function LandingPage() {
  const session = await auth();
  const signedIn = !!session?.user?.id;
  const cta = signedIn ? "/dashboard" : "/login";
  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-20 border-b border-slate-100 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <Logo />
          <nav className="flex items-center gap-2">
            <a href="#how" className="hidden rounded-lg px-3 py-2 text-sm text-slate-600 hover:text-navy-900 sm:inline">How it works</a>
            <a href="#groups" className="hidden rounded-lg px-3 py-2 text-sm text-slate-600 hover:text-navy-900 sm:inline">Groups</a>
            <ButtonLink href={cta} size="sm">{signedIn ? "Open dashboard" : "Sign in with X"}</ButtonLink>
          </nav>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(36,87,230,0.10),transparent_60%)]" />
          <div className="relative mx-auto max-w-6xl px-4 pb-16 pt-16 sm:px-6 sm:pt-24">
            <div className="mx-auto max-w-3xl text-center">
              <span className="inline-flex items-center gap-2 rounded-full border border-accent/20 bg-accent-soft px-3 py-1 text-xs font-medium text-accent">
                <Sparkles className="h-3.5 w-3.5" /> Verified X creators only
              </span>
              <h1 className="mt-6 text-4xl font-semibold tracking-tight text-navy-950 sm:text-6xl">The private network for serious X creators</h1>
              <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-600">
                Sign in with X, get verified automatically, and join a community of creators at your level. Share your best posts, get honest feedback, and grow together without engagement exchanges.
              </p>
              <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <ButtonLink href={cta} className="px-6 py-3 text-base">
                  {signedIn ? "Go to your dashboard" : "Apply with your X account"} <ArrowRight className="h-4 w-4" />
                </ButtonLink>
                <a href="#criteria" className="text-sm font-medium text-navy-700 hover:text-navy-900">See eligibility criteria</a>
              </div>
              <p className="mt-4 text-xs text-slate-500">We use X OAuth. We never see or store your X password.</p>
            </div>
          </div>
        </section>

        <section id="how" className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="grid gap-4 md:grid-cols-3">
            {features.map((f) => (
              <Card key={f.title} className="p-6">
                <f.icon className="h-6 w-6 text-accent" />
                <h3 className="mt-4 font-semibold text-navy-950">{f.title}</h3>
                <p className="mt-2 text-sm text-slate-600">{f.text}</p>
              </Card>
            ))}
          </div>
        </section>

        <section id="criteria" className="bg-slate-50 py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="text-2xl font-semibold tracking-tight text-navy-950 sm:text-3xl">Who can join</h2>
            <p className="mt-2 text-slate-600">Every member meets all five criteria. Nothing is approved on incomplete data.</p>
            <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {criteria.map((c) => (
                <Card key={c.title} className="p-5">
                  <ShieldCheck className="h-5 w-5 text-navy-700" />
                  <p className="mt-3 font-medium text-navy-950">{c.title}</p>
                  <p className="mt-1 text-sm text-slate-600">{c.text}</p>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section id="groups" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-2xl font-semibold tracking-tight text-navy-950 sm:text-3xl">Four groups, one network</h2>
          <p className="mt-2 text-slate-600">Each group has its own private community, directory and discussions.</p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {GROUPS.map((g) => (
              <Card key={g.id} className="p-6">
                <div className="flex items-center gap-2 text-sm font-medium text-accent">
                  <Users className="h-4 w-4" /> Group {g.id}
                </div>
                <p className="mt-3 text-lg font-semibold text-navy-950">{g.name}</p>
                <p className="mt-1 text-sm text-slate-600">{groupRangeLabel(g)}</p>
              </Card>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
          <Card className="flex flex-col items-start gap-4 bg-navy-950 p-8 text-white sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2 text-sm text-navy-200">
                <Ban className="h-4 w-4" /> No follow-for-follow. No like trains. No reciprocity rules.
              </div>
              <p className="mt-2 text-xl font-semibold">Feedback here is always voluntary.</p>
            </div>
            <Link href={cta} className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-medium text-navy-950 hover:bg-navy-50">
              Get started <ArrowRight className="h-4 w-4" />
            </Link>
          </Card>
        </section>
      </main>
      <footer className="border-t border-slate-100 py-8 text-center text-xs text-slate-500">© {new Date().getFullYear()} AIHunter Partner · Not affiliated with X Corp.</footer>
    </div>
  );
}
