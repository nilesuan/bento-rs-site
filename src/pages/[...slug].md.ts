import type { APIRoute, GetStaticPaths } from 'astro';
import { markdown, pages } from '../lib/catalog';
export const getStaticPaths = (() => pages.map(page => ({
  params: { slug: page.slug }, props: { page },
}))) satisfies GetStaticPaths;
export const GET: APIRoute = ({ props }) => new Response(markdown(props.page), {
  headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
});
