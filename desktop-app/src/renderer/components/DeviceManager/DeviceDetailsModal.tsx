import {Device} from 'common/deviceList';
import {v4 as uuidv4} from 'uuid';
import {useEffect, useState, useCallback} from 'react';
import {Icon} from '@iconify/react';
import Button from '../Button';
import Input from '../Input';
import Modal from '../Modal';
import Select from '../Select';

interface ValidationErrors {
  name?: string;
  width?: string;
  height?: string;
  dpr?: string;
}

const MIN_WIDTH = 100;
const MAX_WIDTH = 10000;
const MIN_HEIGHT = 100;
const MAX_HEIGHT = 10000;
const MIN_DPR = 0.5;
const MAX_DPR = 10;
const MIN_NAME_LENGTH = 1;
const MAX_NAME_LENGTH = 100;

interface Props {
  device?: Device;
  onSaveDevice: (device: Device, isNew: boolean) => Promise<void>;
  onRemoveDevice: (device: Device) => void;
  onCopyDevice?: (device: Device) => void;
  existingDevices: Device[];
  isCustom: boolean;
  isOpen: boolean;
  onClose: () => void;
}

const ErrorMessage = ({message}: {message: string}) => (
  <div className="flex items-center gap-1 text-red-500 text-sm">
    <Icon icon="ic:outline-error" fontSize={14} />
    <span>{message}</span>
  </div>
);

const DeviceDetailsModal = ({
  onSaveDevice,
  onRemoveDevice,
  onCopyDevice,
  existingDevices,
  device,
  isOpen,
  onClose,
}: Props) => {
  const [name, setName] = useState<string>(device?.name ?? '');
  const [width, setWidth] = useState<number>(device?.width ?? 400);
  const [height, setHeight] = useState<number>(device?.height ?? 600);
  const [userAgent, setUserAgent] = useState<string>(device?.userAgent ?? '');
  const [type, setType] = useState<string>(device?.type ?? 'phone');
  const [dpr, setDpr] = useState<number>(device?.dpr ?? 1);
  const [isTouchCapable, setIsTouchCapable] = useState<boolean>(device?.isTouchCapable ?? true);
  const [isMobileCapable, setIsMobileCapable] = useState<boolean>(device?.isMobileCapable ?? true);
  const [errors, setErrors] = useState<ValidationErrors>({});

  useEffect(() => {
    if (device) {
      setName(device.name);
      setWidth(device.width);
      setHeight(device.height);
      setUserAgent(device.userAgent);
      setType(device.type);
      setDpr(device.dpr);
      setIsTouchCapable(device.isTouchCapable);
      setIsMobileCapable(device.isMobileCapable);
    } else {
      setName('');
      setWidth(400);
      setHeight(600);
      setUserAgent('');
      setType('phone');
      setDpr(1);
      setIsTouchCapable(true);
      setIsMobileCapable(true);
    }
    setErrors({});
  }, [device]);

  useEffect(() => {
    const desktopUA =
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/87.0.4280.88 Safari/537.36';
    const phoneUA =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 13_2_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/13.0.3 Mobile/15E148 Safari/604.1';
    if ((type === 'phone' || type === 'tablet') && (userAgent === desktopUA || userAgent === '')) {
      setUserAgent(phoneUA);
      setIsMobileCapable(true);
      setIsTouchCapable(true);
    } else if (type === 'notebook' && (userAgent === phoneUA || userAgent === '')) {
      setUserAgent(desktopUA);
      setIsMobileCapable(false);
      setIsTouchCapable(false);
    }
  }, [type, userAgent]);

  const isNew = !device;
  const isCustom = device != null ? device.isCustom ?? false : true;

  const validateName = useCallback((nameValue: string): string | undefined => {
    const trimmedName = nameValue.trim();

    if (trimmedName.length < MIN_NAME_LENGTH) {
      return `Device name must be at least ${MIN_NAME_LENGTH} character(s)`;
    }

    if (trimmedName.length > MAX_NAME_LENGTH) {
      return `Device name must be at most ${MAX_NAME_LENGTH} characters`;
    }

    const existingDevice = existingDevices.find(
      (d) => d.name.trim().toLowerCase() === trimmedName.toLowerCase()
    );
    const doesDeviceExist =
      existingDevice != null && (isNew || existingDevice.id !== device?.id);

    if (doesDeviceExist) {
      return 'Device with this name already exists. Please use a different name';
    }

    return undefined;
  }, [existingDevices, isNew, device?.id]);

  const validateWidth = useCallback((widthValue: number): string | undefined => {
    if (isNaN(widthValue) || widthValue == null) {
      return 'Width must be a valid number';
    }

    if (widthValue < MIN_WIDTH) {
      return `Width must be at least ${MIN_WIDTH}px`;
    }

    if (widthValue > MAX_WIDTH) {
      return `Width must be at most ${MAX_WIDTH}px`;
    }

    if (!Number.isInteger(widthValue)) {
      return 'Width must be an integer';
    }

    return undefined;
  }, []);

  const validateHeight = useCallback((heightValue: number): string | undefined => {
    if (isNaN(heightValue) || heightValue == null) {
      return 'Height must be a valid number';
    }

    if (heightValue < MIN_HEIGHT) {
      return `Height must be at least ${MIN_HEIGHT}px`;
    }

    if (heightValue > MAX_HEIGHT) {
      return `Height must be at most ${MAX_HEIGHT}px`;
    }

    if (!Number.isInteger(heightValue)) {
      return 'Height must be an integer';
    }

    return undefined;
  }, []);

  const validateDpr = useCallback((dprValue: number): string | undefined => {
    if (isNaN(dprValue) || dprValue == null) {
      return 'DPR must be a valid number';
    }

    if (dprValue < MIN_DPR) {
      return `DPR must be at least ${MIN_DPR}`;
    }

    if (dprValue > MAX_DPR) {
      return `DPR must be at most ${MAX_DPR}`;
    }

    return undefined;
  }, []);

  const validateAll = useCallback((): boolean => {
    const newErrors: ValidationErrors = {};

    const nameError = validateName(name);
    if (nameError) {
      newErrors.name = nameError;
    }

    const widthError = validateWidth(width);
    if (widthError) {
      newErrors.width = widthError;
    }

    const heightError = validateHeight(height);
    if (heightError) {
      newErrors.height = heightError;
    }

    const dprError = validateDpr(dpr);
    if (dprError) {
      newErrors.dpr = dprError;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [name, width, height, dpr, validateName, validateWidth, validateHeight, validateDpr]);

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newName = e.target.value;
    setName(newName);
    if (errors.name) {
      const nameError = validateName(newName);
      if (!nameError) {
        setErrors((prev) => ({...prev, name: undefined}));
      }
    }
  };

  const handleWidthChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newWidth = parseInt(e.target.value, 10);
    setWidth(newWidth);
    if (errors.width) {
      const widthError = validateWidth(newWidth);
      if (!widthError) {
        setErrors((prev) => ({...prev, width: undefined}));
      }
    }
  };

  const handleHeightChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newHeight = parseInt(e.target.value, 10);
    setHeight(newHeight);
    if (errors.height) {
      const heightError = validateHeight(newHeight);
      if (!heightError) {
        setErrors((prev) => ({...prev, height: undefined}));
      }
    }
  };

  const handleDprChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newDpr = parseFloat(e.target.value);
    setDpr(newDpr);
    if (errors.dpr) {
      const dprError = validateDpr(newDpr);
      if (!dprError) {
        setErrors((prev) => ({...prev, dpr: undefined}));
      }
    }
  };

  const handleAddDevice = async (): Promise<void> => {
    if (!validateAll()) {
      return;
    }

    const capabilities = [];
    if (isTouchCapable) {
      capabilities.push('touch');
    }
    if (isMobileCapable) {
      capabilities.push('mobile');
    }
    await onSaveDevice(
      {
        id: device?.id ?? uuidv4(),
        name: name.trim(),
        width,
        height,
        userAgent,
        type,
        dpr,
        isTouchCapable,
        isMobileCapable,
        capabilities,
        isCustom,
      },
      isNew
    );

    return onClose();
  };

  const handleCopyDevice = () => {
    if (device && onCopyDevice) {
      onCopyDevice(device);
    }
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={isNew ? 'Add Custom Device' : 'Device Details'}
      >
        <div className="flex flex-col gap-4">
          <div className="flex w-[420px] flex-col gap-2">
            <div className="flex flex-col gap-1">
              <Input
                label="Device Name"
                type="text"
                placeholder="My Mobile Device"
                value={name}
                onChange={handleNameChange}
                disabled={!isCustom}
              />
              {errors.name && <ErrorMessage message={errors.name} />}
            </div>
            <div className="flex flex-col gap-1">
              <Input
                label="Device Width"
                type="number"
                placeholder="1200"
                min={MIN_WIDTH}
                max={MAX_WIDTH}
                value={width}
                onChange={handleWidthChange}
                disabled={!isCustom}
              />
              {errors.width && <ErrorMessage message={errors.width} />}
            </div>
            <div className="flex flex-col gap-1">
              <Input
                label="Device Height"
                type="number"
                placeholder="800"
                min={MIN_HEIGHT}
                max={MAX_HEIGHT}
                value={height}
                onChange={handleHeightChange}
                disabled={!isCustom}
              />
              {errors.height && <ErrorMessage message={errors.height} />}
            </div>
            <div className="flex flex-col gap-1">
              <Input
                label="Device DPR"
                type="number"
                min={MIN_DPR}
                max={MAX_DPR}
                step="0.1"
                value={dpr}
                onChange={handleDprChange}
                disabled={!isCustom}
              />
              {errors.dpr && <ErrorMessage message={errors.dpr} />}
            </div>
            <Select
              label="Device type"
              onChange={(e) => setType(e.target.value)}
              value={type}
              disabled={!isCustom}
            >
              <option value="notebook">Desktop</option>
              <option value="phone">Phone</option>
              <option value="tablet">Tablet</option>
            </Select>
            <Input
              label="User Agent String"
              type="text"
              placeholder="User agent string for this device's network requests"
              value={userAgent}
              onChange={(e) => setUserAgent(e.target.value)}
              disabled={!isCustom}
            />
            <Input
              label="Touch Capable"
              type="checkbox"
              checked={isTouchCapable}
              onChange={(e) => setIsTouchCapable(e.target.checked)}
              disabled={!isCustom}
            />
            <Input
              label="Mobile Capable (Rotatable)"
              type="checkbox"
              checked={isMobileCapable}
              onChange={(e) => setIsMobileCapable(e.target.checked)}
              disabled={!isCustom}
            />
          </div>
          {isCustom ? (
            <div className="flex flex-row justify-between items-center">
              <div className="flex flex-row gap-2">
                {device != null ? (
                  <>
                    {onCopyDevice && (
                      <Button
                        className="bg-blue-500 px-2 text-white hover:bg-blue-700 dark:hover:bg-blue-600"
                        onClick={handleCopyDevice}
                      >
                        <Icon icon="ic:outline-content-copy" className="mr-1" />
                        Copy
                      </Button>
                    )}
                    <Button
                      className="bg-red-500 px-2 text-white hover:bg-red-700 dark:hover:bg-red-600"
                      onClick={async () => {
                        await onRemoveDevice(device);
                        onClose();
                      }}
                    >
                      Delete
                    </Button>
                  </>
                ) : null}
              </div>

              <div className="flex flex-row justify-end gap-2">
                <Button className="px-2" onClick={onClose}>
                  Cancel
                </Button>
                <Button className="px-2" onClick={handleAddDevice} isActive>
                  {isNew ? 'Add' : 'Save'}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-row justify-between items-center">
              {onCopyDevice && (
                <Button
                  className="bg-blue-500 px-2 text-white hover:bg-blue-700 dark:hover:bg-blue-600"
                  onClick={handleCopyDevice}
                >
                  <Icon icon="ic:outline-content-copy" className="mr-1" />
                  Copy as Custom
                </Button>
              )}
              <div className="flex flex-row justify-end gap-2">
                <Button className="px-2" onClick={onClose}>
                  Close
                </Button>
              </div>
            </div>
          )}
        </div>
      </Modal>
    </>
  );
};

export default DeviceDetailsModal;
