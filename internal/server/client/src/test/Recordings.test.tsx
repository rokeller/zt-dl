import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SnackbarProvider } from 'notistack';
import { describe, expect, it, vi } from 'vitest';
import { RecordingListItem } from '../components/RecordingListItem';
import { RecordingsList } from '../components/RecordingsList';
import type { Recording } from '../models';

function recording(overrides: Partial<Recording> = {}): Recording {
    return {
        id: 7,
        program_id: 1,
        cid: 'channel',
        image_url: '/image.jpg',
        partial: false,
        level: 'hd',
        title: 'A title',
        episode_title: 'Episode: One',
        start: '2024-01-01T10:00:00Z',
        end: '2024-01-01T11:00:00Z',
        ...overrides,
    };
}

describe('recording components', () => {
    it('loads recordings, filters future ones, and renders year dividers', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
            ok: true,
            json: async () => [
                recording({ id: 1, start: '2024-01-01T10:00:00Z', end: '2024-01-01T11:00:00Z' }),
                recording({ id: 2, title: 'Future', start: '2099-01-01T10:00:00Z', end: '2099-01-01T11:00:00Z' }),
                recording({ id: 3, title: 'Second', episode_title: '', start: '2023-01-01T10:00:00Z', end: '2023-01-01T11:00:00Z' }),
            ],
        }));

        render(<RecordingsList />);

        await screen.findByText(/A title: Episode: One/);
        expect(screen.getByText('2024')).toBeInTheDocument();
        expect(screen.getByText('2023')).toBeInTheDocument();
        expect(screen.queryByText(/Future/)).not.toBeInTheDocument();
    });

    it('shows an HTTP fetch error', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 503 }));
        render(<RecordingsList />);
        expect(await screen.findByText(/Failed to get recordings \(status: 503\)/)).toBeInTheDocument();
    });

    it('shows a network fetch error', async () => {
        vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
        const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => { });
        render(<RecordingsList />);
        expect(await screen.findByText(/Failed to get recordings \(Error: offline\)/)).toBeInTheDocument();
        expect(errorSpy).toHaveBeenCalled();
    });

    it('enqueues a recording and handles success', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }));
        render(
            <SnackbarProvider>
                <RecordingListItem recording={recording()} />
            </SnackbarProvider>,
        );

        await userEvent.click(screen.getByRole('button', { name: 'comments' }));
        await waitFor(() => expect(fetch).toHaveBeenCalledWith(
            '/api/recordings/7/enqueue',
            expect.objectContaining({ method: 'POST' }),
        ));
        expect(await screen.findByText(/Successfully enqueued download/)).toBeInTheDocument();
    });

    it('handles 409 and HTTP errors', async () => {
        const fetchMock = vi.fn()
            .mockResolvedValueOnce({ ok: false, status: 409 })
            .mockResolvedValueOnce({ ok: false, status: 500 });
        vi.stubGlobal('fetch', fetchMock);

        render(
            <SnackbarProvider>
                <RecordingListItem recording={recording()} />
            </SnackbarProvider>,
        );

        await userEvent.click(screen.getByRole('button', { name: 'comments' }));
        expect(await screen.findByText(/already in the queue/)).toBeInTheDocument();
        await userEvent.click(screen.getByRole('button', { name: 'comments' }));
        expect(await screen.findByText(/Failed to enqueue download/)).toBeInTheDocument();
    });

    it('handles network errors when enqueueing', async () => {
        vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));
        vi.spyOn(console, 'error').mockImplementation(() => { });
        render(
            <SnackbarProvider>
                <RecordingListItem recording={recording({ episode_title: '' })} />
            </SnackbarProvider>,
        );

        await userEvent.click(screen.getByRole('button', { name: 'comments' }));
        expect(await screen.findByText(/network down/)).toBeInTheDocument();
    });
});
