import { ModelView, modelMetadata, parseView } from "../../model-view";

type Props = { params: Promise<{ brand: string; model: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
export async function generateMetadata({ params, searchParams }: Props) {
  const [{ brand, model }, sp] = await Promise.all([params, searchParams]);
  const meta = await modelMetadata(brand, model, null);
  // Filtered and sorted views point to the clean model page and are not indexed themselves.
  return Object.keys(sp).length && parseView(sp) ? { ...meta, robots: { index: false, follow: true } } : meta;
}
export default async function FitModelPage({ params, searchParams }: Props) {
  const [{ brand, model }, sp] = await Promise.all([params, searchParams]);
  return <ModelView brand={brand} slug={model} kindPage={null} sp={sp} />;
}
