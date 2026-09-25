import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { ChipGroup, OnboardingScreen, SelectChip } from '@/components/onboarding-ui';
import { setConfig } from '@/db/config';

const COMPANIES = [
  'Google',
  'Meta',
  'Amazon',
  'Apple',
  'Microsoft',
  'Netflix',
  'Stripe',
  'Airbnb',
  'Uber',
  'LinkedIn',
  'Coinbase',
  'Databricks',
  'OpenAI',
  'Snowflake',
  'Palantir',
  'ByteDance',
  'Salesforce',
  'Adobe',
  'Shopify',
  'Oracle',
  'Anthropic',
];

export default function DreamCompanyStep() {
  const router = useRouter();
  const [company, setCompany] = useState<string | null>(null);

  async function next() {
    if (!company) return;
    try {
      // Config stores target_companies as a JSON array (SPEC section 4) even
      // though onboarding picks a single dream company here.
      await setConfig({ target_companies: [company] });
      router.push('/onboarding/weak-spots');
    } catch (e) {
      Alert.alert('Could not save', String(e));
    }
  }

  return (
    <OnboardingScreen
      stepText="Step 1 of 5"
      title="Dream company"
      subtitle="Which company are you grinding toward? We'll prioritize its tagged problems."
      primaryLabel="Continue"
      onPrimary={next}
      primaryDisabled={!company}>
      <ChipGroup>
        {COMPANIES.map((c) => (
          <SelectChip
            key={c}
            label={c}
            selected={company === c}
            onPress={() => setCompany(c)}
          />
        ))}
      </ChipGroup>
    </OnboardingScreen>
  );
}
