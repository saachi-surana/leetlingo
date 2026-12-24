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

  const go = () => router.push('/onboarding/weak-spots');

  async function next() {
    if (!company) return;
    try {
      // Config stores target_companies as a JSON array (SPEC section 4) even
      // though onboarding picks a single dream company here.
      await setConfig({ target_companies: [company] });
      go();
    } catch (e) {
      Alert.alert('Could not save', String(e));
    }
  }

  return (
    <OnboardingScreen
      step={2}
      title="Dream company"
      subtitle="LeetCode problems tagged with it come first when your Worker has Premium company lists."
      primaryLabel="Continue"
      onPrimary={next}
      onSkip={go}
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
