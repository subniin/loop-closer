import Resolver from '@forge/resolver';

// Stub resolver; real definitions arrive in Task 10.
const resolver = new Resolver();
resolver.define('ping', () => 'pong');
export const handler = resolver.getDefinitions();
