export const formatWeddingDate = (dateString?: string | null): string => {
  if (!dateString) {
    return '';
  }

  try {
    const formatter = new Intl.DateTimeFormat('nl-NL', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      timeZone: 'UTC',
    });

    const date = new Date(`${dateString}T00:00:00Z`);
    return formatter.format(date);
  } catch (error) {
    console.error('Failed to format wedding date', error);
    return '';
  }
};
