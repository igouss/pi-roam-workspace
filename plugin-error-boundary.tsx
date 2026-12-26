import { Component, type ReactNode } from "react";

export interface PluginErrorBoundaryProps {
  readonly resetKey: string;
  readonly fallback: (reset: () => void) => ReactNode;
  readonly children: ReactNode;
}

interface PluginErrorBoundaryState {
  readonly failed: boolean;
  readonly resetKey: string;
}

/**
 * Isolates render-time throws from contributed surfaces, panes, badges, and status items
 * so one faulty plugin cannot unmount the persistent workspace rail or sibling panes (`P3`).
 */
export class PluginErrorBoundary extends Component<
  PluginErrorBoundaryProps,
  PluginErrorBoundaryState
> {
  constructor(props: PluginErrorBoundaryProps) {
    super(props);
    this.state = {
      failed: false,
      resetKey: props.resetKey,
    };
  }

  static getDerivedStateFromError(): Partial<PluginErrorBoundaryState> {
    return { failed: true };
  }

  static getDerivedStateFromProps(
    props: PluginErrorBoundaryProps,
    state: PluginErrorBoundaryState,
  ): PluginErrorBoundaryState | null {
    if (state.resetKey !== props.resetKey) {
      return { failed: false, resetKey: props.resetKey };
    }
    return null;
  }

  private readonly reset = (): void => {
    this.setState({ failed: false, resetKey: this.props.resetKey });
  };

  override render(): ReactNode {
    if (this.state.failed) {
      return this.props.fallback(this.reset);
    }
    return this.props.children;
  }
}
