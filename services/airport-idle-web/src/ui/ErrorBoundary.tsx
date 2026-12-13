import { Component, ReactNode } from 'react';
import { t } from '../i18n';
import { BUILD, copyText, feedbackUrl, noteError, recentErrors } from '../state/diagnostics';

/** Catches a crash in any part of the UI and shows a way out, instead of leaving a blank white page. */
export class ErrorBoundary extends Component<{ children: ReactNode; label?: string }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { noteError(error.message); return { error }; }
  private details() { return [`Cozy Terminal ${BUILD.sha}`, navigator.userAgent, `${this.props.label ?? 'app'}: ${this.state.error?.message}`, ...recentErrors().map(e => e.msg)].join('\n'); }
  render() {
    const e = this.state.error;
    if (!e) return this.props.children;
    return (
      <div className="crash" role="alert">
        <b>{t('Something went wrong.')}</b>
        <small>{e.message}</small>
        <div className="row">
          <button className="crashbtn" onClick={() => location.reload()}>{t('Reload the game')}</button>
          <button className="crashbtn ghost" onClick={() => this.setState({ error: null })}>{t('Try again')}</button>
          <button className="crashbtn ghost" onClick={() => { void copyText(this.details()); }}>{t('Copy details')}</button>
          <a className="crashbtn ghost" href={feedbackUrl(this.details(), 'Crash report')} target="_blank" rel="noopener">{t('Report this')}</a>
        </div>
        <small>{t('Your progress is saved automatically in this browser.')}</small>
      </div>
    );
  }
}
