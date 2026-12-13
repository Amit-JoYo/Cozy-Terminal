import { Component, ReactNode } from 'react';

/** Catches a crash in any part of the UI and shows a way out, instead of leaving a blank white page. */
export class ErrorBoundary extends Component<{ children: ReactNode; label?: string }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  render() {
    const e = this.state.error;
    if (!e) return this.props.children;
    return (
      <div className="crash" role="alert">
        <b>Something went wrong{this.props.label ? ` in the ${this.props.label}` : ''}.</b>
        <small>{e.message}</small>
        <div className="row">
          <button className="crashbtn" onClick={() => location.reload()}>Reload the game</button>
          <button className="crashbtn ghost" onClick={() => this.setState({ error: null })}>Try again</button>
        </div>
        <small>Your progress is saved automatically in this browser.</small>
      </div>
    );
  }
}
