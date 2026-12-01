import { redirect } from 'next/navigation'

type PageProps = { params: Promise<{ slug: string }> }

export default async function CategoryPage({ params }: PageProps) {
  const { slug } = await params
  redirect(`/tools?category=${encodeURIComponent(slug)}`)
}
