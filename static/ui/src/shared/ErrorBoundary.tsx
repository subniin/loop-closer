import { Component, type ReactNode } from 'react';
import SectionMessage, { SectionMessageAction } from '@atlaskit/section-message';

/** Shows a readable message instead of a blank page when a screen fails to render. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <SectionMessage appearance="error" title="Something went wrong on this screen"
        actions={[<SectionMessageAction key="retry" onClick={() => this.setState({ error: null })}>Try again</SectionMessageAction>]}>
        <p>{this.state.error.message}</p>
        <pre style={{ whiteSpace: 'pre-wrap', fontSize: 11 }}>{this.state.error.stack?.split('\n').slice(0, 6).join('\n')}</pre>
      </SectionMessage>
    );
  }
}
