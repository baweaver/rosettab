import React from 'react';
import { refresh } from '../library/refresh';

interface State {
  broken: boolean;
}

// What people see instead of an empty page if something goes wrong.
class Fallback extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { broken: false };

  static getDerivedStateFromError(): State {
    return { broken: true };
  }

  componentDidCatch() {
    refresh();
  }

  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <p style={{ padding: '4rem 1rem', textAlign: 'center' }}>
        This page didn’t load properly.{' '}
        <button onClick={() => window.location.reload()} style={{ textDecoration: 'underline' }}>
          Try again
        </button>
      </p>
    );
  }
}

export default Fallback;
