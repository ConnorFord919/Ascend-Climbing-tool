import { useState } from "react";
import { CLIMB_PHOTO_RULES } from "../../config";
import { climbUploadsKey } from "../../hooks/usePhotoUploads";
import * as photoService from "../../services/photoService";
import type { Photo } from "../../types/photo";
import ConfirmDialog from "../ConfirmDialog";
import AddPhotoButton from "../photos/AddPhotoButton";
import PhotoThumbnail from "../photos/PhotoThumbnail";

interface ClimbPhotosProps {
  climbId: number;
  initial: Photo[];
  // Those the beta map uses, in any version.
  betaMapPhotoIds: number[];
  // Without it the photos can only be looked at.
  canEdit: boolean;
}

// Photos of the climb itself, as opposed to those in a session's notes.
function ClimbPhotos({ climbId, initial, betaMapPhotoIds, canEdit }: ClimbPhotosProps) {
  const [photos, setPhotos] = useState(initial);
  const [deleting, setDeleting] = useState<Photo | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (photos.length === 0 && !canEdit) {
    return null;
  }

  function show(added: Photo) {
    setPhotos((current) => (current.some((photo) => photo.id === added.id) ? current : [...current, added]));
  }

  async function remove({ id }: Photo) {
    setError(null);
    try {
      await photoService.deleteClimbPhoto(climbId, id);
      setPhotos((current) => current.filter((photo) => photo.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the photo.");
    }
  }

  return (
    <section aria-label="Photos" className="mb-8 flex flex-col gap-3">
      <h2 className="text-xl font-bold">Photos</h2>
      {error && (
        <p role="alert" className="rounded bg-red-100 px-3 py-2 text-red-700">
          {error}
        </p>
      )}
      {photos.length > 0 && (
        <ul className="flex flex-wrap gap-3">
          {photos.map((photo) => (
            <li key={photo.id} className="flex max-w-full flex-col gap-1">
              <PhotoThumbnail photo={photo} />
              {canEdit && (
                <button
                  type="button"
                  aria-label="Delete photo"
                  onClick={() => setDeleting(photo)}
                  className="w-fit cursor-pointer rounded text-sm text-charcoal-brown-600 hover:text-red-700 hover:underline"
                >
                  Delete
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {canEdit && (
        <div className="flex flex-wrap items-center gap-2">
          <AddPhotoButton
            uploadsKey={climbUploadsKey(climbId)}
            upload={(photo, uploadId) => photoService.addClimbPhoto(climbId, photo, uploadId)}
            onAdded={show}
            room={Math.max(CLIMB_PHOTO_RULES.maxPhotos - photos.length, 0)}
            className="rounded border border-dashed border-charcoal-brown-300 px-3 py-1 text-sm text-charcoal-brown-600"
          />
        </div>
      )}
      {deleting && (
        <ConfirmDialog
          title="Delete this photo?"
          message={
            betaMapPhotoIds.includes(deleting.id)
              ? "The beta map uses this photo. The map keeps it and its nodes, but you won't be able to add new nodes to it."
              : "This can't be undone."
          }
          confirmLabel="Delete photo"
          onConfirm={() => void remove(deleting)}
          onClose={() => setDeleting(null)}
        />
      )}
    </section>
  );
}

export default ClimbPhotos;
