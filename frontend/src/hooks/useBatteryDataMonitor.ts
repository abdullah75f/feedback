import { useState, useEffect, useRef } from 'react';
import { useBatteryTestMode } from './useBatteryTestMode';

interface BatteryInfo {
  level: number; // 0-1 (percentage as decimal)
  charging: boolean;
  chargingTime: number;
  dischargingTime: number;
}

interface DataUsageEstimate {
  bytesPerMinute: number;
  estimatedSessionUsage: number;
  warningThreshold: number; // MB
}

interface BatteryDataState {
  battery: BatteryInfo | null;
  dataUsage: DataUsageEstimate;
  warnings: {
    lowBattery: boolean;
    highDataUsage: boolean;
    showBatteryWarning: boolean;
    showDataWarning: boolean;
  };
  isMonitoring: boolean;
}

export const useBatteryDataMonitor = () => {
  const { testMode, getTestBatteryData } = useBatteryTestMode();
  
  const [state, setState] = useState<BatteryDataState>({
    battery: null,
    dataUsage: {
      bytesPerMinute: 0,
      estimatedSessionUsage: 0,
      warningThreshold: 50 // 50MB default threshold
    },
    warnings: {
      lowBattery: false,
      highDataUsage: false,
      showBatteryWarning: false,
      showDataWarning: false
    },
    isMonitoring: false
  });

  const dataTransferredRef = useRef(0);
  const sessionStartRef = useRef<number>(0);
  const batteryCheckIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const warningShownRef = useRef({ battery: false, data: false });

  // Initialize battery API monitoring
  useEffect(() => {
    let cleanup: (() => void) | undefined;
    
    const initBatteryMonitoring = async () => {
      // Use test data if in test mode
      if (testMode) {
        const testBattery = getTestBatteryData();
        if (testBattery) {
          setState(prev => ({ ...prev, battery: testBattery }));
        }
        return;
      }

      try {
        // @ts-ignore - Battery API is experimental
        const battery = await navigator.getBattery?.();
        
        if (battery) {
          const updateBatteryInfo = () => {
            setState(prev => ({
              ...prev,
              battery: {
                level: battery.level,
                charging: battery.charging,
                chargingTime: battery.chargingTime,
                dischargingTime: battery.dischargingTime
              }
            }));
          };

          // Initial battery info
          updateBatteryInfo();

          // Listen for battery events
          battery.addEventListener('chargingchange', updateBatteryInfo);
          battery.addEventListener('levelchange', updateBatteryInfo);

          cleanup = () => {
            battery.removeEventListener('chargingchange', updateBatteryInfo);
            battery.removeEventListener('levelchange', updateBatteryInfo);
          };
        }
      } catch (error) {
        console.log('Battery API not supported:', error);
      }
    };

    initBatteryMonitoring();
    
    return () => {
      if (cleanup) cleanup();
    };
  }, [testMode, getTestBatteryData]);

  // Monitor battery level and show warnings
  useEffect(() => {
    if (state.isMonitoring && state.battery) {
      const { level, charging } = state.battery;
      const lowBattery = level < 0.15 && !charging; // 15% threshold
      
      setState(prev => ({
        ...prev,
        warnings: {
          ...prev.warnings,
          lowBattery,
          showBatteryWarning: lowBattery && !warningShownRef.current.battery
        }
      }));

      if (lowBattery && !warningShownRef.current.battery) {
        warningShownRef.current.battery = true;
      }
    }
  }, [state.battery?.level, state.battery?.charging, state.isMonitoring]);

  // Monitor data usage
  useEffect(() => {
    if (state.isMonitoring) {
      const sessionDurationMinutes = (Date.now() - sessionStartRef.current) / (1000 * 60);
      const bytesPerMinute = sessionDurationMinutes > 0 ? dataTransferredRef.current / sessionDurationMinutes : 0;
      const estimatedSessionUsage = dataTransferredRef.current / (1024 * 1024); // Convert to MB
      
      const highDataUsage = estimatedSessionUsage > state.dataUsage.warningThreshold;

      setState(prev => ({
        ...prev,
        dataUsage: {
          ...prev.dataUsage,
          bytesPerMinute,
          estimatedSessionUsage
        },
        warnings: {
          ...prev.warnings,
          highDataUsage,
          showDataWarning: highDataUsage && !warningShownRef.current.data
        }
      }));

      if (highDataUsage && !warningShownRef.current.data) {
        warningShownRef.current.data = true;
      }
    }
  }, [dataTransferredRef.current, state.isMonitoring, state.dataUsage.warningThreshold]);

  const startMonitoring = () => {
    sessionStartRef.current = Date.now();
    dataTransferredRef.current = 0;
    warningShownRef.current = { battery: false, data: false };
    
    setState(prev => ({
      ...prev,
      isMonitoring: true,
      warnings: {
        lowBattery: false,
        highDataUsage: false,
        showBatteryWarning: false,
        showDataWarning: false
      }
    }));

    // Start periodic battery checks
    batteryCheckIntervalRef.current = setInterval(() => {
      // Battery state is updated via event listeners
    }, 30000); // Check every 30 seconds
  };

  const stopMonitoring = () => {
    setState(prev => ({
      ...prev,
      isMonitoring: false
    }));

    if (batteryCheckIntervalRef.current) {
      clearInterval(batteryCheckIntervalRef.current);
      batteryCheckIntervalRef.current = null;
    }
  };

  const trackDataTransfer = (bytes: number) => {
    if (state.isMonitoring) {
      dataTransferredRef.current += bytes;
    }
  };

  const dismissWarning = (type: 'battery' | 'data') => {
    setState(prev => ({
      ...prev,
      warnings: {
        ...prev.warnings,
        showBatteryWarning: type === 'battery' ? false : prev.warnings.showBatteryWarning,
        showDataWarning: type === 'data' ? false : prev.warnings.showDataWarning
      }
    }));
  };

  const getDataUsageEstimate = (durationMinutes: number) => {
    const { bytesPerMinute } = state.dataUsage;
    if (bytesPerMinute === 0) {
      // Estimate based on payload size: ~4KB every 4 seconds = ~60KB per minute
      return (durationMinutes * 60 * 1024) / (1024 * 1024); // Convert to MB
    }
    return (durationMinutes * bytesPerMinute) / (1024 * 1024); // Convert to MB
  };

  const getBatteryTimeEstimate = () => {
    if (!state.battery || state.battery.charging) return null;
    
    // Rough estimate: high CPU/network usage drains ~15-20% per hour
    const currentLevel = state.battery.level;
    const estimatedHoursRemaining = (currentLevel / 0.175); // Assuming 17.5% drain per hour
    
    return estimatedHoursRemaining;
  };

  return {
    battery: state.battery,
    dataUsage: state.dataUsage,
    warnings: state.warnings,
    isMonitoring: state.isMonitoring,
    startMonitoring,
    stopMonitoring,
    trackDataTransfer,
    dismissWarning,
    getDataUsageEstimate,
    getBatteryTimeEstimate
  };
};
