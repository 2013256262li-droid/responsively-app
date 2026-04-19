import {useEffect, useState, useMemo} from 'react';
import {Icon} from '@iconify/react';
import {useDispatch, useSelector} from 'react-redux';
import {DndProvider} from 'react-dnd';
import {HTML5Backend} from 'react-dnd-html5-backend';
import {v4 as uuidv4} from 'uuid';
import {
  selectActiveSuite,
  setDevices,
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

const DeviceManager = () => {
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState<boolean>(false);
  const [selectedDevice, setSelectedDevice] = useState<Device | undefined>(undefined);
  const dispatch = useDispatch();
  const activeSuite = useSelector(selectActiveSuite);
  const devices = activeSuite.devices?.map((id) => getDevicesMap()[id]);
  const [searchText, setSearchText] = useState<string>('');
  const [customDevices, setCustomDevices] = useState<Device[]>(
    window.electron.store.get('deviceManager.customDevices')
  );

  const allDevices = useMemo(() => [...defaultDevices, ...customDevices], [customDevices]);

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

  const saveCustomDevices = (newCustomDevices: Device[]) => {
    setCustomDevices(newCustomDevices);
    window.electron.store.set('deviceManager.customDevices', newCustomDevices);
  };

  const onSaveDevice = async (device: Device, isNew: boolean) => {
    const newCustomDevices = isNew
      ? [...customDevices, device]
      : customDevices.map((d) => (d.id === device.id ? device : d));
    saveCustomDevices(newCustomDevices);
    if (isNew) {
      dispatch(
        setSuiteDevices({
          suite: activeSuite.id,
          devices: [...activeSuite.devices, device.id],
        })
      );
    }
  };

  const onRemoveDevice = (device: Device) => {
    const newCustomDevices = customDevices.filter((d) => d.id !== device.id);
    saveCustomDevices(newCustomDevices);
    dispatch(
      setSuiteDevices({
        suite: activeSuite.id,
        devices: activeSuite.devices.filter((d) => d !== device.id),
      })
    );
  };

  const onCopyDevice = (device: Device) => {
    const existingNames = allDevices.map((d) => d.name);
    const newName = generateUniqueName(device.name, existingNames);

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

    dispatch(
      setSuiteDevices({
        suite: activeSuite.id,
        devices: [...activeSuite.devices, copiedDevice.id],
      })
    );

    setSelectedDevice(undefined);
    setIsDetailsModalOpen(false);
  };

  const onShowDeviceDetails = (device: Device) => {
    setSelectedDevice(device);
    setIsDetailsModalOpen(true);
  };

  const DeviceGroup = ({
    title,
    devices,
    isCustom = false,
  }: {
    title: string;
    devices: Device[];
    isCustom?: boolean;
  }) => {
    if (devices.length === 0) {
      return null;
    }

    return (
      <AccordionItem title={title}>
        <div className="ml-4 flex flex-row flex-wrap gap-4">
          {devices.map((device) => (
            <DeviceLabel
              device={device}
              key={device.id}
              onShowDeviceDetails={onShowDeviceDetails}
              disableSelectionControls={
                devices.find((d) => d.id === device.id) != null && devices.length === 1
              }
            />
          ))}
        </div>
      </AccordionItem>
    );
  };

  const hasFilteredDefaultDevices = Object.values(groupedDefaultDevices).some(
    (arr) => arr.length > 0
  );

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
              <>
                <AccordionItem title="DEFAULT DEVICES BY BRAND">
                  <Accordion>
                    <DeviceGroup
                      title={`APPLE DEVICES (${groupedDefaultDevices[DeviceSource.APPLE].length})`}
                      devices={groupedDefaultDevices[DeviceSource.APPLE]}
                    />
                    <DeviceGroup
                      title={`GOOGLE DEVICES (${groupedDefaultDevices[DeviceSource.GOOGLE].length})`}
                      devices={groupedDefaultDevices[DeviceSource.GOOGLE]}
                    />
                    <DeviceGroup
                      title={`SAMSUNG DEVICES (${groupedDefaultDevices[DeviceSource.SAMSUNG].length})`}
                      devices={groupedDefaultDevices[DeviceSource.SAMSUNG]}
                    />
                    <DeviceGroup
                      title={`MICROSOFT DEVICES (${groupedDefaultDevices[DeviceSource.MICROSOFT].length})`}
                      devices={groupedDefaultDevices[DeviceSource.MICROSOFT]}
                    />
                    <DeviceGroup
                      title={`OTHER MOBILE DEVICES (${groupedDefaultDevices[DeviceSource.OTHER_MOBILE].length})`}
                      devices={groupedDefaultDevices[DeviceSource.OTHER_MOBILE]}
                    />
                    <DeviceGroup
                      title={`OTHER DESKTOP DEVICES (${groupedDefaultDevices[DeviceSource.OTHER_DESKTOP].length})`}
                      devices={groupedDefaultDevices[DeviceSource.OTHER_DESKTOP]}
                    />
                  </Accordion>
                </AccordionItem>
              </>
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
