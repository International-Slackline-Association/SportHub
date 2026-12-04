'use client';
import { getIn, useFormikContext } from 'formik';
import Image from 'next/image';
import { useRef, useState } from 'react';
import { EventSubmissionFormValues } from '../../types';
import styles from './styles.module.css';
import { Button } from '@slacklineinternational/onsight/react';
import { FormikFormField } from '@ui/Form';
import { cn } from '@utils/cn';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png','image/gif','image/bmp'];

export default function FileInputField() {
  const { values, errors, setFieldValue } = useFormikContext<EventSubmissionFormValues>();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const formError = getIn(errors, 'event.profileUrl');

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file) return;

    // Validate file type
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setUploadError('Image file must use extension jpeg, jpg, png, gif, or bmp');
      return;
    }

    // Validate file size (max 5MB)
    const maxSize = 5 * 1024 * 1024;
    if (file.size > maxSize) {
      setUploadError('Image size must be less than 5MB');
      return;
    }
    
    setUploadError(null);

    // Create preview URL
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      setFieldValue('event.profileUrl', result);
    };
    reader.readAsDataURL(file);
  };

  const handleButtonClick = () => {
    fileInputRef.current?.click();
  };

  const handleRemove = () => {
    setFieldValue('event.profileUrl', '');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <FormikFormField
      id="event.profileUrl"
      label="Profile Image"
      error={uploadError || (typeof formError === 'string' ? formError : undefined)}
    >
      <input
        accept="image/*"
        aria-label="Upload image"
        capture="environment"
        onChange={handleFileSelect}
        id="profile-image-input"
        ref={fileInputRef}
        style={{ display: 'none' }}
        type="file"
      />
      {values.event.profileUrl ? (
        <div style={{ position: 'relative' }}>
          <Image
            alt="Event profile image preview"
            className={styles.youtubeThumbnail}
            width={1280}
            height={720}
            src={values.event.profileUrl}
          />
          <div className={cn("cluster", "gap-2", "mt-3")}>
            <Button
              onClick={handleButtonClick}
              variant="neutral"
            >
              Change Image
            </Button>
            <Button
              onClick={handleRemove}
              variant="danger-secondary"
            >
              Remove
            </Button>
          </div>
        </div>
      ) : (
        <div className={styles.uploadPlaceholder}>
          <p className={styles.uploadText}>
            No image selected
          </p>
          <Button
            onClick={handleButtonClick}
            variant="secondary"
          >
            Upload Image
          </Button>
        </div>
      )}

    </FormikFormField>
  );
}