import React from 'react'

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { failed: false }
  }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error, info) {
    console.error('HisaabPro UI error:', error, info?.componentStack)
  }

  render() {
    if (this.state.failed) {
      return <main className="recovery-screen">
        <section className="recovery-card">
          <div className="recovery-mark">H</div>
          <h1>HisaabPro needs to recover</h1>
          <p>An unexpected screen error occurred. Your last locally saved records should remain in this browser.</p>
          <button onClick={() => window.location.reload()}>Reload app</button>
          <small>If the issue repeats, export any available backup and contact support with the browser console error.</small>
        </section>
      </main>
    }
    return this.props.children
  }
}
