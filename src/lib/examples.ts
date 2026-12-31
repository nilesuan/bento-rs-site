import { getNamedType, isLeafType, isObjectType, type GraphQLField, type GraphQLOutputType } from 'graphql';

function selection(type: GraphQLOutputType, depth = 0): string {
  const value = getNamedType(type);
  if (!isObjectType(value)) return '';
  const fields = value.getFields();
  if (fields.nodes && depth < 2) {
    return ' { nodes' + selection(fields.nodes.type, depth + 1) + ' pageInfo { hasNextPage endCursor } }';
  }
  const names = Object.values(fields)
    .filter(f => !f.args.length && isLeafType(getNamedType(f.type)))
    .map(f => f.name).slice(0, 4);
  return ' { ' + (names.join(' ') || '__typename') + ' }';
}

// An executable operation with variables, so callers can supply their own data in GraphiQL.
export function graphqlExample(root: string, field: GraphQLField<unknown, unknown>) {
  const args = field.args.map(arg => arg.name + ': $' + arg.name);
  const variables = field.args.map(arg => '$' + arg.name + ': ' + arg.type);
  const params = (items: string[], indent = '') => {
    if (!items.length) return '';
    const oneLine = items.join(', ');
    const line = '\n' + indent;
    return oneLine.length > 55 ? '(' + line + '  ' + items.join(line + '  ') + line + ')' : '(' + oneLine + ')';
  };
  const name = field.name[0].toUpperCase() + field.name.slice(1);
  return [
    root.toLowerCase() + ' ' + name + params(variables) + ' {',
    '  ' + field.name + params(args, '  ') + selection(field.type),
    '}',
  ].join('\n');
}

const email = 'ada@example.com';
const password = 'correct horse battery staple';
const sampleBodies: Record<string, object> = {
  SignUpRequest: { email, password, name: 'Ada' },
  SignInRequest: { email, password },
  ConnectAppRequest: { email, password },
  ChangePasswordRequest: { currentPassword: password, newPassword: 'another local example' },
  EmailRequest: { email },
  LinkTokenRequest: { token: '<email token>' },
  ResetPasswordRequest: { token: '<reset token>', password: 'another local example' },
  RefreshTokenRequest: { refreshToken: '<refresh token>' },
  CreateServiceAccountRequest: { name: 'reporter' },
  CreateClientSecretRequest: {},
  PlaceOrderRequest: { totalCents: 4200 },
  PutRoleRequest: { description: 'Support staff' },
  PutGroupRequest: { description: 'Support team' },
  PutPolicyRequest: {
    document: { Statement: [{ Effect: 'Allow', Action: 'orders:GetOrder', Resource: 'urn:bento::orders:order/*' }] },
  },
  RolloutRequest: { percent: 10 },
};

export function curlExample(method: string, path: string, body?: string) {
  const route = path.replace(/\{(\w+)\}/g, (_, name) => '$' + '{' + name.toUpperCase() + ':?}');
  const upload = method === 'post' && path === '/api/v1/files';
  const query = upload ? '?name=notes.txt' : path.endsWith('/auth/authorize') ? '?${QUERY:?}' : '';
  const lines = [`curl -i -X ${method.toUpperCase()} "http://localhost:8080${route}${query}"`];
  if (!path.includes('/auth/') || /\/auth\/(change-password|connected-apps|resend-verification|sign-out-others)(\/|$)/.test(path)) {
    lines.push('-H "Authorization: Bearer $TOKEN"');
  }
  if (upload) {
    lines.push("-H 'Content-Type: text/plain'", "--data-binary 'Hello, Bento'");
  } else if (body === 'TokenForm') {
    lines.push('-u "$CLIENT_ID:$CLIENT_SECRET"', "-d 'grant_type=client_credentials'");
  } else if (body) {
    lines.push("-H 'Content-Type: application/json'");
    const example = sampleBodies[body];
    lines.push(example ? "-d '" + JSON.stringify(example) + "'" : '--data-binary @request.json');
  }
  return ['```sh', lines.join(' \\\n  '), '```'].join('\n');
}
