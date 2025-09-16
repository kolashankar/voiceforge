import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import ErrorBoundary from '@/components/error-boundary';

// Test component that can throw errors on demand
const ErrorThrower = ({ errorType, label }: { errorType?: string; label?: string }) => {
  const [shouldThrow, setShouldThrow] = useState(false);

  if (shouldThrow) {
    switch (errorType) {
      case 'render':
        throw new Error('Test render error - This is intentional for testing error boundary');
      case 'network':
        throw new Error('Network request failed - This is intentional for testing error boundary');
      case 'critical':
        throw new Error('Critical system error - This is intentional for testing error boundary');
      default:
        throw new Error('Generic test error - This is intentional for testing error boundary');
    }
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {label || 'Error Test Component'}
          <Badge variant="outline" className="text-xs">
            {errorType || 'generic'}
          </Badge>
        </CardTitle>
        <CardDescription>
          Click the button below to trigger a {errorType || 'generic'} error
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button
          onClick={() => setShouldThrow(true)}
          variant="destructive"
          className="w-full"
          data-testid={`button-trigger-${errorType || 'generic'}-error`}
        >
          Trigger {errorType || 'Generic'} Error
        </Button>
      </CardContent>
    </Card>
  );
};

// Test component that works normally
const NormalComponent = () => {
  const [count, setCount] = useState(0);

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>Normal Component</CardTitle>
        <CardDescription>
          This component should work normally and not trigger any errors
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="text-2xl font-bold" data-testid="text-counter">
          Count: {count}
        </div>
        <div className="flex gap-2">
          <Button
            onClick={() => setCount(count + 1)}
            data-testid="button-increment"
          >
            Increment
          </Button>
          <Button
            onClick={() => setCount(0)}
            variant="outline"
            data-testid="button-reset"
          >
            Reset
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};

export default function ErrorBoundaryTestPage() {
  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-bold">Error Boundary Test Suite</h1>
          <p className="text-muted-foreground">
            Test different error boundary levels and scenarios to ensure proper error handling
          </p>
        </div>

        {/* Component Level Error Boundaries */}
        <div className="space-y-4">
          <h2 className="text-2xl font-semibold">Component Level Error Boundaries</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <ErrorBoundary level="component">
              <ErrorThrower errorType="render" label="Component Error Test" />
            </ErrorBoundary>
            
            <ErrorBoundary level="component">
              <ErrorThrower errorType="network" label="Network Error Test" />
            </ErrorBoundary>
            
            <ErrorBoundary level="component">
              <NormalComponent />
            </ErrorBoundary>
          </div>
        </div>

        {/* Page Level Error Boundary */}
        <div className="space-y-4">
          <h2 className="text-2xl font-semibold">Page Level Error Boundary</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <ErrorBoundary level="page">
              <ErrorThrower errorType="render" label="Page Level Test" />
            </ErrorBoundary>
            
            <ErrorBoundary level="page">
              <NormalComponent />
            </ErrorBoundary>
          </div>
        </div>

        {/* Critical Level Error Boundary */}
        <div className="space-y-4">
          <h2 className="text-2xl font-semibold">Critical Level Error Boundary</h2>
          <div className="grid grid-cols-1 gap-4">
            <ErrorBoundary level="critical">
              <ErrorThrower errorType="critical" label="Critical Error Test" />
            </ErrorBoundary>
          </div>
        </div>

        {/* Info Section */}
        <Card>
          <CardHeader>
            <CardTitle>Test Instructions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <h4 className="font-semibold">What to test:</h4>
              <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground">
                <li>Click any "Trigger Error" button to test the error boundary</li>
                <li>Verify the error fallback UI appears with the correct error level styling</li>
                <li>Test the "Try Again" button to reset the error boundary</li>
                <li>Test the "Copy Error ID" button and check for toast notification</li>
                <li>For page-level errors, test the "Go Home" button navigation</li>
                <li>Verify error details are expandable and show stack traces</li>
                <li>Check that normal components continue working after errors in other components</li>
              </ul>
            </div>
            <div className="space-y-2">
              <h4 className="font-semibold">Expected behavior:</h4>
              <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground">
                <li>Component level: Shows minimal error UI, affects only that component</li>
                <li>Page level: Shows larger error UI with "Go Home" button</li>
                <li>Critical level: Shows prominent red-styled error UI</li>
                <li>Error IDs should be unique and copyable</li>
                <li>Toast notifications should appear when copying error IDs</li>
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}