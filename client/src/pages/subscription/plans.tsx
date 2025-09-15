import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sidebar } from "@/components/layout/sidebar/navigation";
import { TopBar } from "@/components/layout/topbar/header";
import { useFirebaseAuth } from "@/hooks/auth/use-firebase-auth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { trackEvent } from "@/lib/analytics";

interface PricingPlan {
  id: string;
  name: string;
  price: number;
  interval: string;
  features: string[];
  credits: number;
  isPopular?: boolean;
  isCurrentPlan?: boolean;
}

const plans: PricingPlan[] = [
  {
    id: 'free',
    name: 'Free',
    price: 0,
    interval: 'month',
    credits: 100,
    features: [
      '100 credits per month',
      'Basic voice selection',
      'Standard quality export',
      'Community support',
    ],
  },
  {
    id: 'pro',
    name: 'Professional',
    price: 29,
    interval: 'month',
    credits: 1000,
    isPopular: true,
    features: [
      '1,000 credits per month',
      'Premium voice library',
      'HD quality export',
      'Emotion preservation',
      'Priority processing',
      'Email support',
    ],
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    price: 99,
    interval: 'month',
    credits: 5000,
    features: [
      '5,000 credits per month',
      'Custom voice cloning',
      '4K quality export',
      'Advanced emotion analysis',
      'Bulk processing',
      'API access',
      'Dedicated support',
    ],
  },
];

export default function SubscriptionPlans() {
  const { user } = useFirebaseAuth();
  const { toast } = useToast();
  const [isAnnual, setIsAnnual] = useState(false);

  const { data: currentSubscription } = useQuery({
    queryKey: ['/api/subscription'],
    enabled: !!user,
  });

  const createSubscriptionMutation = useMutation({
    mutationFn: async (planId: string) => {
      const response = await apiRequest("POST", "/api/create-subscription", { planId });
      return response.json();
    },
    onSuccess: (data) => {
      if (data.clientSecret) {
        // Redirect to Stripe checkout or handle payment
        toast({
          title: "Redirecting to Payment",
          description: "You'll be redirected to complete your subscription.",
        });
        trackEvent('subscription_initiated', 'billing', data.planId);
      }
    },
    onError: (error: any) => {
      toast({
        title: "Subscription Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const cancelSubscriptionMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/cancel-subscription");
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Subscription Cancelled",
        description: "Your subscription has been cancelled successfully.",
      });
      trackEvent('subscription_cancelled', 'billing');
    },
    onError: (error: any) => {
      toast({
        title: "Cancellation Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const getDiscountedPrice = (price: number) => {
    return isAnnual ? Math.round(price * 0.8) : price; // 20% discount for annual
  };

  const getCurrentPlanId = () => {
    return user?.subscriptionPlan || 'free';
  };

  const isCurrentPlan = (planId: string) => {
    return getCurrentPlanId() === planId;
  };

  if (!user) {
    return (
      <div className="h-screen flex items-center justify-center bg-background">
        <Card className="w-full max-w-md mx-4">
          <CardHeader>
            <CardTitle className="text-center">Authentication Required</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-center text-muted-foreground mb-4">
              Please sign in to view subscription plans
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-background">
      <Sidebar />
      <main className="flex-1 flex flex-col overflow-hidden">
        <TopBar title="Subscription Plans" subtitle="Choose the perfect plan for your needs" />
        
        <div className="flex-1 p-6 overflow-y-auto">
          <div className="max-w-6xl mx-auto space-y-8">
            {/* Current Subscription Status */}
            <Card data-testid="card-current-subscription">
              <CardHeader>
                <CardTitle>Current Subscription</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-4">
                    <div>
                      <h3 className="text-lg font-semibold text-foreground capitalize">
                        {user.subscriptionPlan || 'Free'} Plan
                      </h3>
                      <p className="text-sm text-muted-foreground">
                        {user.credits || 0} credits remaining
                      </p>
                    </div>
                    <Badge 
                      variant={user.subscriptionStatus === 'active' ? 'default' : 'secondary'}
                      data-testid="badge-subscription-status"
                    >
                      {user.subscriptionStatus || 'inactive'}
                    </Badge>
                  </div>
                  {user.subscriptionPlan !== 'free' && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => cancelSubscriptionMutation.mutate()}
                      disabled={cancelSubscriptionMutation.isPending}
                      data-testid="button-cancel-subscription"
                    >
                      Cancel Subscription
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Billing Interval Toggle */}
            <div className="flex justify-center">
              <div className="bg-muted p-1 rounded-lg">
                <div className="flex items-center space-x-1">
                  <Button
                    variant={!isAnnual ? "default" : "ghost"}
                    size="sm"
                    onClick={() => setIsAnnual(false)}
                    data-testid="button-monthly"
                  >
                    Monthly
                  </Button>
                  <Button
                    variant={isAnnual ? "default" : "ghost"}
                    size="sm"
                    onClick={() => setIsAnnual(true)}
                    data-testid="button-annual"
                  >
                    Annual
                    <Badge variant="secondary" className="ml-2">
                      Save 20%
                    </Badge>
                  </Button>
                </div>
              </div>
            </div>

            {/* Pricing Plans */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {plans.map((plan) => {
                const price = getDiscountedPrice(plan.price);
                const isPopular = plan.isPopular;
                const isCurrent = isCurrentPlan(plan.id);
                
                return (
                  <Card 
                    key={plan.id} 
                    className={`relative ${isPopular ? 'border-primary shadow-lg' : ''} ${isCurrent ? 'ring-2 ring-secondary' : ''}`}
                    data-testid={`card-plan-${plan.id}`}
                  >
                    {isPopular && (
                      <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                        <Badge className="bg-primary text-primary-foreground">
                          Most Popular
                        </Badge>
                      </div>
                    )}
                    
                    {isCurrent && (
                      <div className="absolute -top-3 right-4">
                        <Badge variant="outline" className="bg-secondary text-secondary-foreground">
                          Current Plan
                        </Badge>
                      </div>
                    )}

                    <CardHeader className="text-center pb-2">
                      <CardTitle className="text-xl" data-testid={`text-plan-name-${plan.id}`}>
                        {plan.name}
                      </CardTitle>
                      <div className="mt-4">
                        <span className="text-4xl font-bold text-foreground" data-testid={`text-plan-price-${plan.id}`}>
                          ${price}
                        </span>
                        <span className="text-muted-foreground">
                          /{isAnnual ? 'year' : plan.interval}
                        </span>
                      </div>
                      {isAnnual && plan.price > 0 && (
                        <p className="text-sm text-muted-foreground">
                          <span className="line-through">${plan.price * 12}</span> 
                          {' '}Save ${Math.round(plan.price * 12 * 0.2)}
                        </p>
                      )}
                    </CardHeader>
                    
                    <CardContent className="space-y-6">
                      <div className="text-center">
                        <div className="text-2xl font-bold text-secondary">
                          {plan.credits.toLocaleString()}
                        </div>
                        <div className="text-sm text-muted-foreground">
                          Credits per {isAnnual ? 'year' : 'month'}
                        </div>
                      </div>

                      <ul className="space-y-3">
                        {plan.features.map((feature, index) => (
                          <li key={index} className="flex items-start space-x-3">
                            <i className="fas fa-check text-secondary mt-0.5 flex-shrink-0"></i>
                            <span className="text-sm text-foreground">{feature}</span>
                          </li>
                        ))}
                      </ul>

                      <div className="pt-4">
                        {isCurrent ? (
                          <Button variant="outline" className="w-full" disabled>
                            Current Plan
                          </Button>
                        ) : plan.id === 'free' ? (
                          <Button variant="outline" className="w-full" disabled>
                            Free Forever
                          </Button>
                        ) : (
                          <Button
                            className="w-full"
                            onClick={() => createSubscriptionMutation.mutate(plan.id)}
                            disabled={createSubscriptionMutation.isPending}
                            data-testid={`button-subscribe-${plan.id}`}
                          >
                            {createSubscriptionMutation.isPending ? (
                              <>
                                <div className="animate-spin w-4 h-4 border-2 border-current border-t-transparent rounded-full mr-2" />
                                Processing...
                              </>
                            ) : (
                              <>
                                <i className="fas fa-rocket mr-2"></i>
                                {getCurrentPlanId() === 'free' ? 'Upgrade Now' : 'Switch Plan'}
                              </>
                            )}
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            {/* FAQ Section */}
            <Card data-testid="card-faq">
              <CardHeader>
                <CardTitle>Frequently Asked Questions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h4 className="font-medium text-foreground mb-2">What are credits?</h4>
                  <p className="text-sm text-muted-foreground">
                    Credits are used to process your videos. Each minute of video typically uses 10-20 credits 
                    depending on the complexity and quality settings.
                  </p>
                </div>
                
                <div>
                  <h4 className="font-medium text-foreground mb-2">Can I cancel anytime?</h4>
                  <p className="text-sm text-muted-foreground">
                    Yes, you can cancel your subscription at any time. You'll continue to have access 
                    to your plan features until the end of your billing cycle.
                  </p>
                </div>

                <div>
                  <h4 className="font-medium text-foreground mb-2">Do unused credits roll over?</h4>
                  <p className="text-sm text-muted-foreground">
                    No, credits reset each billing cycle. However, any projects in progress will be completed 
                    even if you run out of credits.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
