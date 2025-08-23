import { useState, useEffect, useCallback } from 'react';

// This hook is for testing purposes - it simulates battery conditions
// to easily test the performance modals
export const useBatteryTestMode = () => {
  const [testMode, setTestMode] = useState(false);
  const [simulatedBattery, setSimulatedBattery] = useState(10); // 10% for testing

  useEffect(() => {
    // Enable test mode in development by adding ?testBattery=true to URL
    const urlParams = new URLSearchParams(window.location.search);
    const enableTest = urlParams.get('testBattery') === 'true';
    
    if (enableTest) {
      setTestMode(true);
      console.log('🔋 Battery test mode enabled - simulating low battery');
    }
  }, []);

  const getTestBatteryData = useCallback(() => {
    if (!testMode) return null;
    
    return {
      level: simulatedBattery / 100,
      charging: false,
      chargingTime: Infinity,
      dischargingTime: 3600 // 1 hour
    };
  }, [testMode, simulatedBattery]);

  const setBatteryLevel = useCallback((level: number) => {
    setSimulatedBattery(Math.max(0, Math.min(100, level)));
  }, []);

  return {
    testMode,
    simulatedBattery,
    getTestBatteryData,
    setBatteryLevel,
    enableTestMode: () => setTestMode(true),
    disableTestMode: () => setTestMode(false)
  };
};
