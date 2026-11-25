import { CircleAlert } from 'lucide-react-native';
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Button, Screen, Text } from '@/components/ui';
import { logStartupStage } from '@/lib/startup-logger';
import { ThemeProvider, useTheme } from '@/theme';

type StartupErrorBoundaryProps = {
  children: ReactNode;
  onRetry: () => void;
};

type StartupErrorBoundaryState = {
  failed: boolean;
};

/** Keeps a render-time startup throw from becoming a blank or frozen screen. */
export class StartupErrorBoundary extends Component<
  StartupErrorBoundaryProps,
  StartupErrorBoundaryState
> {
  state: StartupErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): StartupErrorBoundaryState {
    return { failed: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    logStartupStage('render error');
  }

  private handleRetry = (): void => {
    logStartupStage('startup retry');
    this.setState({ failed: false });
    this.props.onRetry();
  };

  render(): ReactNode {
    if (this.state.failed) {
      return (
        <SafeAreaProvider>
          <ThemeProvider>
            <StartupErrorScreen onRetry={this.handleRetry} />
          </ThemeProvider>
        </SafeAreaProvider>
      );
    }
    return this.props.children;
  }
}

export function StartupErrorScreen({ onRetry }: { onRetry: () => void }) {
  const { colors } = useTheme();

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']} style={styles.container}>
      <View style={[styles.iconCircle, { backgroundColor: colors.dangerSoft }]}>
        <CircleAlert size={30} color={colors.danger} strokeWidth={1.6} />
      </View>

      <Text variant="h1" align="center">
        CodeBro could not start
      </Text>
      <Text variant="body" color="textSecondary" align="center" style={styles.body}>
        Something went wrong while opening the app. Try again.
      </Text>
      <Button title="Retry" onPress={onRetry} accessibilityHint="Restarts CodeBro" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 16,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    maxWidth: 340,
  },
});
