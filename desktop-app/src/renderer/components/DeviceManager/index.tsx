import {useEffect, useState, useMemo, useCallback} from 'react';
import {Icon} from '@iconify/react';
import {useDispatch, useSelector} from 'react-redux';
import {DndProvider} from 'react-dnd';
import {HTML5Backend} from 'react-dnd-html5-backend';
import {v4 as uuidv4} from 'uuid';
import {
  selectActiveSuite,
  setSuiteDevices,
} from 'renderer/store/features/device-manager';
import {APP_VIEWS, setAppView} from 'renderer/store/features/ui';
import {defaultDevices, Device, getDevicesMap} from 'common/deviceList';

import Button from '../Button';
import DeviceLabel from './DeviceLabel';
import DeviceDetailsModal from './DeviceDetailsModal';
import {PreviewSuites} from './PreviewSuites';
import {ManageSuitesTool} from './PreviewSuites/ManageSuitesTool/ManageSuitesTool';
import {Divider} from '../Divider';
import {AccordionItem, Accordion} from '../Accordion';

enum DeviceSource {
  APPLE = 'Apple',
  GOOGLE = 'Google',
  SAMSUNG = 'Samsung',
  MICROSOFT = 'Microsoft',
  OTHER_MOBILE = 'Other Mobile',
  OTHER_DESKTOP = 'Other Desktop',
  CUSTOM = 'Custom',
}

interface DevicesBySource {
  [DeviceSource.APPLE]: Device[];
  [DeviceSource.GOOGLE]: Device[];
  [DeviceSource.SAMSUNG]: Device[];
  [DeviceSource.MICROSOFT]: Device[];
  [DeviceSource.OTHER_MOBILE]: Device[];
  [DeviceSource.OTHER_DESKTOP]: Device[];
  [DeviceSource.CUSTOM]: Device[];
}

const getDeviceSource = (device: Device): DeviceSource => {
  if (device.isCustom) {
    return DeviceSource.CUSTOM;
  }

  const id = parseInt(device.id, 10);

  if (isNaN(id)) {
    return DeviceSource.CUSTOM;
  }

  if (id >= 10000 && id <= 19999) {
    return DeviceSource.APPLE;
  }
  if (id >= 20000 && id <= 29999) {
    return DeviceSource.GOOGLE;
  }
  if (id >= 30000 && id <= 39999) {
    return DeviceSource.SAMSUNG;
  }
  if (id >= 40000 && id <= 49999) {
    return DeviceSource.MICROSOFT;
  }
  if (id >= 50000 && id <= 59999) {
    return DeviceSource.OTHER_MOBILE;
  }
  if (id >= 90000 && id <= 99999) {
    return DeviceSource.OTHER_DESKTOP;
  }

  return DeviceSource.OTHER_MOBILE;
};

const filterDevices = (devices: Device[], filter: string) => {
  const sanitizedFilter = filter.trim().toLowerCase();

  return devices.filter((device: Device) =>
    `${device.name.toLowerCase()}${device.width}x${device.height}`.includes(sanitizedFilter)
  );
};

const groupDevicesBySource = (devices: Device[]): DevicesBySource => {
  const grouped: DevicesBySource = {
    [DeviceSource.APPLE]: [],
    [DeviceSource.GOOGLE]: [],
    [DeviceSource.SAMSUNG]: [],
    [DeviceSource.MICROSOFT]: [],
    [DeviceSource.OTHER_MOBILE]: [],
    [DeviceSource.OTHER_DESKTOP]: [],
    [DeviceSource.CUSTOM]: [],
  };

  devices.forEach((device) => {
    const source = getDeviceSource(device);
    grouped[source].push(device);
  });

  return grouped;
};

const generateUniqueName = (baseName: string, existingNames: string[]): string => {
  const copySuffix = ' (Copy)';
  let candidateName = baseName + copySuffix;
  let counter = 2;

  const normalizedExisting = existingNames.map((n) => n.trim().toLowerCase());

  while (normalizedExisting.includes(candidateName.trim().toLowerCase())) {
    candidateName = `${baseName} (Copy ${counter})`;
    counter++;
  }

  return candidateName;
};

const STORAGE_KEY = 'deviceManager.customDevices';

const getStoredCustomDevices = (): Device[] => {
  try {
    const stored = window.electron.store.get(STORAGE_KEY);
    if (Array.isArray(stored)) {
      return stored.filter((d): d is Device => d != null && typeof d === 'object' && 'id' in d);
    }
  } catch (e) {
    console.error('Error reading custom devices from storage:', e);
  }
  return [];
};

const setStoredCustomDevices = (devices: Device[]): void => {
  try {
    window.electron.store.set(STORAGE_KEY, devices);
  } catch (e) {
    console.error('Error saving custom devices to storage:', e);
  }
};

const DeviceManager = () => {
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState<boolean>(false);
  const [selectedDevice, setSelectedDevice] = useState<Device | undefined>(undefined);
  const dispatch = useDispatch();
  const activeSuite = useSelector(selectActiveSuite);

  const [searchText, setSearchText] = useState<string>('');
  const [customDevices, setCustomDevices] = useState<Device[]>(getStoredCustomDevices);

  const suiteDeviceIds = useMemo(() => {
    return activeSuite.devices?.filter((id) => id != null) ?? [];
  }, [activeSuite.devices]);

  const allDevices = useMemo(() => {
    const devicesMap = getDevicesMap();
    return [...defaultDevices, ...customDevices].filter(
      (d): d is Device => d != null && d.id != null
    );
  }, [customDevices]);

  const allDeviceNames = useMemo(() => {
    return allDevices.map((d) => d.name);
  }, [allDevices]);

  const filteredDefaultDevices = useMemo(
    () => filterDevices(defaultDevices, searchText),
    [searchText]
  );

  const filteredCustomDevices = useMemo(
    () => filterDevices(customDevices, searchText),
    [customDevices, searchText]
  );

  const groupedDefaultDevices = useMemo(
    () => groupDevicesBySource(filteredDefaultDevices),
    [filteredDefaultDevices]
  );

  const saveCustomDevices = useCallback(
    (newCustomDevices: Device[]) => {
      const validDevices = newCustomDevices.filter(
        (d): d is Device => d != null && d.id != null
      );
      setCustomDevices(validDevices);
      setStoredCustomDevices(validDevices);
    },
    []
  );

  const onSaveDevice = useCallback(
    async (device: Device, isNew: boolean) => {
      if (!device || !device.id) {
        return;
      }

      const validDevice: Device = {
        ...device,
        id: device.id,
        name: device.name?.trim() || 'Unnamed Device',
        isCustom: true,
      };

      let newCustomDevices: Device[];
      if (isNew) {
        newCustomDevices = [...customDevices, validDevice];
      } else {
        newCustomDevices = customDevices.map((d) =>
          d.id === validDevice.id ? validDevice : d
        );
      }

      saveCustomDevices(newCustomDevices);

      if (isNew && !suiteDeviceIds.includes(validDevice.id)) {
        dispatch(
          setSuiteDevices({
            suite: activeSuite.id,
            devices: [...suiteDeviceIds, validDevice.id],
          })
        );
      }
    },
    [customDevices, suiteDeviceIds, activeSuite.id, dispatch, saveCustomDevices]
  );

  const onRemoveDevice = useCallback(
    (device: Device) => {
      if (!device || !device.id) {
        return;
      }

      const newCustomDevices = customDevices.filter((d) => d.id !== device.id);
      saveCustomDevices(newCustomDevices);

      if (suiteDeviceIds.includes(device.id)) {
        const newSuiteDevices = suiteDeviceIds.filter((id) => id !== device.id);

        if (newSuiteDevices.length === 0) {
          return;
        }

        dispatch(
          setSuiteDevices({
            suite: activeSuite.id,
            devices: newSuiteDevices,
          })
        );
      }
    },
    [customDevices, suiteDeviceIds, activeSuite.id, dispatch, saveCustomDevices]
  );

  const onCopyDevice = useCallback(
    (device: Device) => {
      if (!device) {
        return;
      }

      const newName = generateUniqueName(device.name, allDeviceNames);

      const copiedDevice: Device = {
        id: uuidv4(),
        name: newName,
        width: device.width,
        height: device.height,
        userAgent: device.userAgent,
        type: device.type,
        dpr: device.dpr,
        isTouchCapable: device.isTouchCapable,
        isMobileCapable: device.isMobileCapable,
        capabilities: [...(device.capabilities || [])],
        isCustom: true,
      };

      const newCustomDevices = [...customDevices, copiedDevice];
      saveCustomDevices(newCustomDevices);

      if (!suiteDeviceIds.includes(copiedDevice.id)) {
        dispatch(
          setSuiteDevices({
            suite: activeSuite.id,
            devices: [...suiteDeviceIds, copiedDevice.id],
          })
        );
      }

      setSelectedDevice(undefined);
      setIsDetailsModalOpen(false);
    },
    [
      customDevices,
      allDeviceNames,
      suiteDeviceIds,
      activeSuite.id,
      dispatch,
      saveCustomDevices,
    ]
  );

  const onShowDeviceDetails = useCallback((device: Device) => {
    setSelectedDevice(device);
    setIsDetailsModalOpen(true);
  }, []);

  const isDeviceInSuite = useCallback(
    (deviceId: string): boolean => {
      return suiteDeviceIds.includes(deviceId);
    },
    [suiteDeviceIds]
  );

  const isLastDeviceInSuite = useCallback(
    (deviceId: string): boolean => {
      return suiteDeviceIds.length === 1 && suiteDeviceIds[0] === deviceId;
    },
    [suiteDeviceIds]
  );

  const DeviceGroup = ({
    title,
    groupDevices,
  }: {
    title: string;
    groupDevices: Device[];
  }) => {
    if (groupDevices.length === 0) {
      return null;
    }

    return (
      <AccordionItem title={title}>
        <div className="ml-4 flex flex-row flex-wrap gap-4">
          {groupDevices.map((device) => (
            <DeviceLabel
              device={device}
              key={device.id}
              onShowDeviceDetails={onShowDeviceDetails}
              disableSelectionControls={isLastDeviceInSuite(device.id)}
            />
          ))}
        </div>
      </AccordionItem>
    );
  };

  const hasFilteredDefaultDevices = Object.values(groupedDefaultDevices).some(
    (arr) => arr.length > 0
  );

  useEffect(() => {
    const stored = getStoredCustomDevices();
    const currentIds = new Set(customDevices.map((d) => d.id));
    const storedIds = new Set(stored.map((d) => d.id));

    if (currentIds.size !== storedIds.size || stored.some((d) => !currentIds.has(d.id))) {
      setCustomDevices(stored);
    }
  }, [customDevices]);

  return (
    <div className="mx-auto flex w-4/5 flex-col gap-4 rounded-lg p-8">
      <div className="flex w-full justify-end text-3xl">
        <Button onClick={() => dispatch(setAppView(APP_VIEWS.BROWSER))} title="Close">
          <Icon icon="ic:round-close" fontSize={18} />
        </Button>
      </div>
      <div>
        <div className="flex items-center justify-end justify-between ">
          <h2 className="text-2xl font-bold">Device Manager</h2>
          <ManageSuitesTool setCustomDevicesState={setCustomDevices} />
        </div>
        <Divider />
        <Accordion>
          <AccordionItem title="MANAGE SUITES">
            <PreviewSuites />
          </AccordionItem>
        </Accordion>
        <Divider />
        <div className="my-4 flex items-start justify-end justify-between">
          <div className="flex w-fit flex-col items-start px-1">
            <h2 className="text-2xl font-bold">Manage Devices</h2>
          </div>
          <div className="flex w-fit items-center bg-white px-1 dark:bg-slate-900">
            <Icon icon="ic:outline-search" height={24} />
            <input
              className="w-60 rounded bg-inherit px-2 py-1 focus:outline-none"
              placeholder="Search by name or dimensions ..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
            />
          </div>
        </div>

        <Accordion>
          <>
            {hasFilteredDefaultDevices ? (
              <AccordionItem title="DEFAULT DEVICES BY BRAND">
                <Accordion>
                  <DeviceGroup
                    title={`APPLE DEVICES (${groupedDefaultDevices[DeviceSource.APPLE].length})`}
                    groupDevices={groupedDefaultDevices[DeviceSource.APPLE]}
                  />
                  <DeviceGroup
                    title={`GOOGLE DEVICES (${groupedDefaultDevices[DeviceSource.GOOGLE].length})`}
                    groupDevices={groupedDefaultDevices[DeviceSource.GOOGLE]}
                  />
                  <DeviceGroup
                    title={`SAMSUNG DEVICES (${groupedDefaultDevices[DeviceSource.SAMSUNG].length})`}
                    groupDevices={groupedDefaultDevices[DeviceSource.SAMSUNG]}
                  />
                  <DeviceGroup
                    title={`MICROSOFT DEVICES (${groupedDefaultDevices[DeviceSource.MICROSOFT].length})`}
                    groupDevices={groupedDefaultDevices[DeviceSource.MICROSOFT]}
                  />
                  <DeviceGroup
                    title={`OTHER MOBILE DEVICES (${groupedDefaultDevices[DeviceSource.OTHER_MOBILE].length})`}
                    groupDevices={groupedDefaultDevices[DeviceSource.OTHER_MOBILE]}
                  />
                  <DeviceGroup
                    title={`OTHER DESKTOP DEVICES (${groupedDefaultDevices[DeviceSource.OTHER_DESKTOP].length})`}
                    groupDevices={groupedDefaultDevices[DeviceSource.OTHER_DESKTOP]}
                  />
                </Accordion>
              </AccordionItem>
            ) : searchText.length > 0 ? (
              <AccordionItem title="DEFAULT DEVICES BY BRAND">
                <div className="m-10 flex w-full items-center justify-center">
                  Sorry, no matching default devices found.
                  <Icon icon="mdi:emoticon-sad-outline" className="ml-1" />
                </div>
              </AccordionItem>
            ) : null}

            <AccordionItem
              title={`CUSTOM DEVICES${filteredCustomDevices.length > 0 ? ` (${filteredCustomDevices.length})` : ''}`}
            >
              <div className="ml-4 flex flex-row flex-wrap gap-4">
                {filteredCustomDevices.map((device) => (
                  <DeviceLabel
                    device={device}
                    key={device.id}
                    onShowDeviceDetails={onShowDeviceDetails}
                    disableSelectionControls={isLastDeviceInSuite(device.id)}
                  />
                ))}
                {customDevices.length === 0 ? (
                  <div className="m-10 flex w-full flex-col items-center justify-center">
                    <span>No custom devices added yet!</span>
                    <Button
                      className="m-4 rounded-l"
                      onClick={() => setIsDetailsModalOpen(true)}
                      isActive
                    >
                      <Icon icon="ic:baseline-add" />
                      <span className="pl-2 pr-2">Add Custom Device</span>
                    </Button>
                  </div>
                ) : null}
                {customDevices.length > 0 && filteredCustomDevices.length === 0 ? (
                  <div className="m-10 flex w-full items-center justify-center">
                    Sorry, no matching custom devices found.
                    <Icon icon="mdi:emoticon-sad-outline" className="ml-1" />
                  </div>
                ) : null}
                <Button
                  className={
                    customDevices.length < 1 || filteredCustomDevices.length < 1
                      ? 'hidden'
                      : 'rounded-l'
                  }
                  onClick={() => setIsDetailsModalOpen(true)}
                  isActive
                >
                  <Icon icon="ic:baseline-add" />
                  <span className="pl-2 pr-2">Add Custom Device</span>
                </Button>
              </div>
            </AccordionItem>
          </>
        </Accordion>
      </div>
      <DeviceDetailsModal
        onSaveDevice={onSaveDevice}
        onRemoveDevice={onRemoveDevice}
        onCopyDevice={onCopyDevice}
        existingDevices={allDevices}
        isCustom={selectedDevice?.isCustom ?? false}
        isOpen={isDetailsModalOpen}
        onClose={() => {
          setSelectedDevice(undefined);
          setIsDetailsModalOpen(false);
        }}
        device={selectedDevice}
      />
    </div>
  );
};

const DeviceManagerWithDnd = () => (
  <DndProvider backend={HTML5Backend}>
    <DeviceManager />
  </DndProvider>
);

export default DeviceManagerWithDnd;
