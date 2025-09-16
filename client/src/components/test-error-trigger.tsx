import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import ErrorBoundary from '@/components/error-boundary';

// Test component that can throw errors on demand
const ErrorThrower = ({ errorType }: { errorType?: string }) => {
  const [shouldThrow, setShouldThrow] = useState(false);

  if (shouldThrow) {
    switch (errorType) {
      case 'render':
        throw new Error('Test render error - This is intentional for testing error boundary');
      case 'async':
        // Simulate async error
        setTimeout(() => {
          throw new Error('Test async error - This is intentional for testing');
        }, 100);
        break;
      case 'network':
        throw new Error('Network request failed - This is intentional for testing error boundary');
      default:
        throw new Error('Generic test error - This is intentional for testing error boundary');
    }
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>Error Boundary Test</CardTitle>
        <CardDescription>
          Test the error boundary implementation with different error types
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        <Button
          onClick={() => setShouldThrow(true)}
          variant="destructive"
          className="w-full"
          data-testid="button-trigger-error"
        >
          Trigger Render Error
        </Button>
        
        <Button
          onClick={() => {
            // Test error boundary with async error
            Promise.reject(new Error('Async error test - This is intentional'));
          }}
          variant="outline"
          className="w-full"
          data-testid="button-trigger-async-error"
        >
          Trigger Async Error (Won't be caught)
        </Button>

        <Button
          onClick={() => {
            // Test manual error triggering
            try {
              throw new Error('Manual error test');
            } catch (error) {
              console.error('Caught manual error:', error);
            }
          }}
          variant="secondary"
          className="w-full"
          data-testid="button-manual-error"
        >
          Test Manual Error (Handled)
        </Button>
      </CardContent>
    </Card>
  );
};

// Test component with nested error boundaries
export const ErrorBoundaryTest = () => {
  return (
    <div className="p-4 space-y-4">
      <h2 className="text-2xl font-bold mb-4">Error Boundary Test Suite</h2>
      
      {/* Component Level Error Boundary */}
      <div className="grid gap-4 md:grid-cols-2">
        <ErrorBoundary level="component">
          <ErrorThrower />
        </ErrorBoundary>
        
        {/* Page Level Error Boundary */}
        <ErrorBoundary level="page">
          <ErrorThrower errorType="network" />
        </ErrorBoundary>
      </div>

      {/* Critical Level Error Boundary */}
      <ErrorBoundary level="critical">
        <ErrorThrower errorType="render" />
      </ErrorBoundary>
    </div>
  );
};

export default ErrorBoundaryTest;