import { notFound } from "next/navigation";
import { isKind } from "../../../../../lib/fit/reference";
import { ModelView, modelMetadata } from "../../../model-view";

type Props = { params: Promise<{ brand: string; model: string; kind: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
const kindSlug = (k: string) => k.replace(/-/g, "_");
export async function generateMetadata({ params, searchParams }: Props) {
  const [{ brand, model, kind }, sp] = await Promise.all([params, searchParams]);
  if (!isKind(kindSlug(kind))) return {};
  const meta = await modelMetadata(brand, model, kindSlug(kind) as never);
  return Object.keys(sp).length ? { ...meta, robots: { index: false, follow: true } } : meta;
}
export default async function FitKindPage({ params, searchParams }: Props) {
  const [{ brand, model, kind }, sp] = await Promise.all([params, searchParams]);
  if (!isKind(kindSlug(kind))) notFound();
  return <ModelView brand={brand} slug={model} kindPage={kindSlug(kind) as never} sp={sp} />;
}
