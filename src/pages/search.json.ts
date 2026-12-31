import MarkdownIt from 'markdown-it';
import GithubSlugger from 'github-slugger';
import { pages } from '../lib/catalog';
import { href, links } from '../lib/source';

const aliases: Record<string, string> = {
  docs: 'get started getting started installation install setup run guide',
  'guides/add-a-module': 'create new module generator scaffold cargo xtask new-module',
  'guides/add-a-use-case': 'create new use case generator scaffold cargo xtask new-use-case',
  'guides/change-the-database-schema': 'SQL new migration migrations cargo xtask new-migration',
  'guides/new-project': 'cargo bento new update create new app scaffold CLI',
  'guides/use-an-identity-provider': 'oidc sso firebase',
  'docs/security': 'authorization permissions access control jwt',
  'docs/configuration': 'environment variables env',
  'api/auth': 'login register authentication signup signin logout password',
  'ai': 'LLM Codex Claude ChatGPT llms.txt',
};

export function GET() {
  const md = new MarkdownIt();
  const index = pages.flatMap(page => {
    const slugger = new GithubSlugger();
    const url = href(page.slug);
    const section = links.find(l => url.startsWith(l.href))!.title;
    const base = { url, section, title: page.title, heading: '', aliases: '', text: '' };
    const results = [{ ...base, aliases: aliases[page.slug] || '', text: page.description }];
    const tokens = md.parse(page.body, {});
    tokens.forEach((token, i) => {
      const text = token.children?.map(t => t.content).join('') ?? token.content;
      if (token.type === 'inline' && tokens[i-1]?.type === 'heading_open') {
        results.push({ ...base, url: url + '#' + slugger.slug(text), heading: text });
      } else if (page.slug === 'docs/configuration' && token.type === 'tr_open' && tokens[i+1].type === 'td_open') {
        const heading = tokens[i+2].children?.find(t => t.type === 'code_inline')?.content;
        if (heading) results.push({ ...base, url: url + '#env-' + heading.replace(/[<>]/g,'').toLowerCase(), heading });
      } else if (['inline', 'fence'].includes(token.type)) {
        results.at(-1)!.text += ' ' + text.replace(/\s+/g,' ');
      }
    });
    return results;
  });
  return Response.json(index);
}
