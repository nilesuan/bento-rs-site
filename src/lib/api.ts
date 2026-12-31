import { buildSchema, isEnumType, isInputObjectType, isObjectType, isSpecifiedScalarType } from 'graphql';
import { readSource, type Page } from './source';
import { curlExample, graphqlExample } from './examples';

type Schema = {
  $ref?: string;
  type?: string | string[];
  format?: string;
  enum?: string[];
  items?: Schema;
  oneOf?: Schema[];
  description?: string;
  required?: string[];
  properties?: Record<string, Schema>;
  default?: unknown;
  maximum?: number;
  minimum?: number;
};
type Payload = { content?: Record<string, { schema: Schema }>; description?: string; $ref?: string };
type Operation = {
  summary: string;
  description?: string;
  parameters?: { name: string; in: string; schema: Schema; description?: string; required?: boolean }[];
  requestBody?: Payload;
  responses: Record<string, Payload>;
};
type Spec = {
  paths: Record<string, Record<string, Operation>>;
  components: { schemas: Record<string, Schema>; responses: Record<string, Payload> };
};

const code = (text: string) => '`' + text + '`';
const line = (text?: string) => text?.replaceAll('\n', ' ').replaceAll('|', '\\|') ?? '';
const refName = (schema: Schema | Payload) => schema.$ref?.split('/').pop();
const schemaLink = (name: string) => `[${code(name)}](/api/schemas/#${name.toLowerCase()})`;

function typeLabel(schema: Schema): string {
  if (schema.oneOf) return schema.oneOf.map(typeLabel).join(' or ');
  if (schema.items) return typeLabel(schema.items) + '[]';
  if (schema.$ref) return schemaLink(refName(schema)!);
  const type = Array.isArray(schema.type) ? schema.type.join(' or ') : schema.type;
  return code([type, schema.format].filter(Boolean).join(' · ') || 'JSON');
}

function constraints(schema: Schema) {
  return [
    schema.minimum != null && `Min ${schema.minimum}.`,
    schema.maximum != null && `Max ${schema.maximum}.`,
    schema.default != null && `Default ${code(String(schema.default))}.`,
  ].filter(Boolean).join(' ');
}

function fields(schema: Schema) {
  if (!schema.properties) return '';
  return [
    '| Field | Type | Required | Description |',
    '| --- | --- | --- | --- |',
    ...Object.entries(schema.properties).map(([name, type]) =>
      `| ${code(name)} | ${typeLabel(type)} | ${schema.required?.includes(name) ? 'Yes' : 'No'} | ${line(type.description)} ${constraints(type)} |`),
  ].join('\n');
}

const openapi = 'server/openapi.json';
const doc: Spec = JSON.parse(readSource(openapi));
const resources: Record<string, string> = {
  auth: 'Authentication', users: 'Users', orders: 'Orders', files: 'Files',
  features: 'Feature flags', jobs: 'Jobs', 'service-accounts': 'Service accounts',
  roles: 'Roles', policies: 'Policies', groups: 'Groups', identity: 'Identity changes',
  access: 'Access changes', audit: 'Audit log',
};

function operation(verb: string, path: string, op: Operation) {
  const parts = [`## ${verb.toUpperCase()} ${path}`, [op.summary, op.description].filter(Boolean).join(' ')];
  const request = Object.values(op.requestBody?.content ?? {})[0]?.schema;
  if (path.endsWith('/auth/authorize')) {
    parts.push('Set `QUERY` to the original query string from the app, without the leading `?`. See [Connect apps with OAuth](/guides/let-people-connect-apps/).');
  }
  const example = curlExample(verb, path, request && refName(request));
  if (example.includes('@request.json')) parts.push('Save a JSON body matching the request schema below as `request.json`.');
  parts.push(example);
  if (op.parameters?.length) {
    parts.push([
      '| Parameter | In | Type | Required | Description |',
      '| --- | --- | --- | --- | --- |',
      ...op.parameters.map(p => `| ${code(p.name)} | ${p.in} | ${typeLabel(p.schema)} | ${p.required ? 'Yes' : 'No'} | ${line(p.description)} ${constraints(p.schema)} |`),
    ].join('\n'));
  }
  for (const [media, { schema }] of Object.entries(op.requestBody?.content ?? {})) {
    parts.push(`**Request body** · ${code(media)} · ${typeLabel(schema)}`);
    const body = doc.components.schemas[refName(schema) ?? ''] ?? schema;
    if (body.description) parts.push(body.description);
    if (body.properties) parts.push(fields(body));
  }
  parts.push(Object.entries(op.responses).map(([status, response]) => {
    const result = doc.components.responses[refName(response) ?? ''] ?? response;
    const types = Object.values(result.content ?? {}).map(c => typeLabel(c.schema));
    return `- **${status === 'default' ? 'Error' : status}** ${line(result.description)} ${types.join(' or ')}`.trimEnd();
  }).join('\n'));
  return parts.join('\n\n');
}

export function restReference(): Page[] {
  const groups: Record<string, string[]> = Object.create(null);
  for (const [path, methods] of Object.entries(doc.paths)) {
    const name = path.split('/')[3];
    if (!/^[a-z0-9-]+$/.test(name)) throw new Error('Expected a versioned REST resource at ' + path);
    for (const [verb, op] of Object.entries(methods)) {
      (groups[name] ??= []).push(operation(verb, path, op));
    }
  }
  const labels = Object.keys(groups).map(name => [name, resources[name] || name[0].toUpperCase() + name.slice(1).replaceAll('-', ' ')]);
  const order = Object.keys(resources);
  const rank = (name: string) => order.includes(name) ? order.indexOf(name) : order.length;
  const pages = labels.sort(([a], [b]) => rank(a) - rank(b)).map(([name, title]) => ({
    slug: 'api/' + name, title, group: 'REST', source: openapi,
    description: `${title} endpoints, request parameters, and responses for the Bento REST API.`,
    body: [
      'Use a local test database and a [test session](/docs/first-request/). Replace placeholders in angle brackets and set the shell variables shown in each example before running it.',
      ...groups[name],
    ].join('\n\n'),
  }));
  pages.push({
    slug: 'api/schemas', title: 'Schemas', group: 'REST', source: openapi,
    description: 'Input and response types from the OpenAPI document.',
    body: Object.entries(doc.components.schemas).map(([name, schema]) =>
      [`## ${name}`, schema.description, schema.enum?.map(code).join(' · '), fields(schema) || typeLabel(schema)]
        .filter(Boolean).join('\n\n')).join('\n\n'),
  });
  return pages;
}

export function graphqlReference(): Page[] {
  const source = 'server/schema.graphql';
  const schema = buildSchema(readSource(source));
  const types = Object.values(schema.getTypeMap()).filter(type =>
    !type.name.startsWith('__') && !isSpecifiedScalarType(type) && !['Query', 'Mutation'].includes(type.name));
  const linkedType = (value: string) => {
    const name = value.replace(/[\[\]!]/g, '');
    return types.some(type => type.name === name)
      ? `[${code(value)}](/api/types/#${name.toLowerCase()})` : code(value);
  };
  const pages = [schema.getQueryType()!, schema.getMutationType()!].map(root => {
    const title = root.name === 'Query' ? 'Queries' : 'Mutations';
    return {
      source, slug: 'api/' + title.toLowerCase(), title, group: 'GraphQL',
      description: `${title} available at POST /graphql with arguments and result types.`,
      body: Object.values(root.getFields()).map(field => {
        return [
          '## ' + field.name, field.description,
          '```graphql\n' + graphqlExample(root.name, field) + '\n```',
          ...field.args.map(arg => `**${arg.name}** · ${linkedType(String(arg.type))} ${line(arg.description ?? '')}`.trimEnd()),
          '**Returns** · ' + linkedType(String(field.type)),
        ].filter(Boolean).join('\n\n');
      }).join('\n\n'),
    };
  });
  pages.push({
    source, slug: 'api/types', title: 'Types', group: 'GraphQL',
    description: 'Objects, input types, scalars and enums from the Bento GraphQL schema.',
    body: types.map(type => {
      const parts = ['## ' + type.name, type.description];
      if (isEnumType(type)) parts.push(type.getValues().map(v => code(v.name)).join(' · '));
      if (isObjectType(type) || isInputObjectType(type)) {
        parts.push(['| Field | Type | Description |', '| --- | --- | --- |',
          ...Object.values(type.getFields()).map(f =>
            `| ${code(f.name)} | ${linkedType(String(f.type))} | ${line(f.description ?? '')} |`),
        ].join('\n'));
      }
      return parts.filter(Boolean).join('\n\n');
    }).join('\n\n'),
  });
  return pages;
}
