import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SnackbarProvider } from 'notistack';
import { describe, expect, it, vi } from 'vitest';
import { DownloadProgress } from '../components/DownloadProgress';
import { QueueFabMenu } from '../components/QueueFabMenu';
import { StreamSelectionDialog } from '../components/StreamSelectionDialog';
import type { PendingDownload, SourceStream } from '../models';

function renderWithSnackbar(ui: React.ReactNode) {
    return render(<SnackbarProvider maxSnack={10}>{ui}</SnackbarProvider>);
}

describe('queue components', () => {
    it('renders download progress and elapsed/remaining labels', () => {
        render(
            <DownloadProgress
                filename='movie.mp4'
                progress={{ completed: 0.25, elapsed: '00:01', remaining: '00:03' }}
            />,
        );
        expect(screen.getByText('00:01')).toBeInTheDocument();
        expect(screen.getByText('00:03')).toBeInTheDocument();
        expect(screen.getByText('movie.mp4')).toBeInTheDocument();
        expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '25');
    });

    it('opens the queue menu and dequeues an item', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }));
        const queue: PendingDownload[] = [{ recordingId: 12, filename: 'A/very:long filename.mp4' }];
        renderWithSnackbar(<QueueFabMenu queue={queue} />);

        await userEvent.click(screen.getByRole('button', { name: 'queue' }));
        await userEvent.click(screen.getByTitle('Click to remove'));

        await waitFor(() => expect(fetch).toHaveBeenCalledWith(
            '/api/recordings/12/dequeue',
            { method: 'POST' },
        ));
        expect(await screen.findByText(/Successfully removed download/)).toBeInTheDocument();
    });

    it('shows the empty queue item and handles dequeue errors', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));
        const { rerender } = renderWithSnackbar(<QueueFabMenu />);
        await userEvent.click(screen.getByRole('button', { name: 'queue' }));
        expect(await screen.findByText('No pending downloads in queue')).toBeInTheDocument();
        await userEvent.click(screen.getByText('No pending downloads in queue'));

        rerender(
            <SnackbarProvider maxSnack={10}>
                <QueueFabMenu queue={[{ recordingId: 5, filename: 'bad.mp4' }]} />
            </SnackbarProvider>,
        );
        await userEvent.click(screen.getByRole('button', { name: 'queue' }));
        await userEvent.click(screen.getByTitle('Click to remove'));
        expect(await screen.findByText(/Failed to remove download/)).toBeInTheDocument();
    });

    it('handles dequeue network exceptions', async () => {
        vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
        vi.spyOn(console, 'error').mockImplementation(() => { });
        renderWithSnackbar(<QueueFabMenu queue={[{ recordingId: 5, filename: 'bad.mp4' }]} />);
        await userEvent.click(screen.getByRole('button', { name: 'queue' }));
        await userEvent.click(screen.getByTitle('Click to remove'));
        expect(await screen.findByText(/offline/)).toBeInTheDocument();
    });

    it('sorts streams, toggles selections, and submits', () => {
        const onClose = vi.fn();
        const streams: SourceStream[] = [
            { index: 3, type: 'video', desc: 'High' },
            { index: 1, type: 'audio', desc: 'Stereo' },
            { index: 2, type: 'audio', desc: 'English' },
        ];
        render(<StreamSelectionDialog open sourceStreams={streams} onClose={onClose} />);

        expect(screen.getByText('High')).toBeInTheDocument();
        const submit = screen.getByRole('button', { name: 'Submit' });
        expect(submit).toBeDisabled();

        fireEvent.click(screen.getByText('High'));
        expect(submit).toBeEnabled();
        fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
        expect(onClose).toHaveBeenCalledWith([{ index: 3, type: 'video', desc: 'High' }]);

        fireEvent.click(screen.getByText('High'));
        expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();
    });
});
