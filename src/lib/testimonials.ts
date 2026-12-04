export type Testimonial = {
  name: string;
  business: string;
  quote: string;
  photoUrl?: string;
};

// TODO(owner): add real, named customer quotes (first name, business, a specific outcome).
// The homepage testimonial section stays hidden until at least one entry is added.
export const testimonials: Testimonial[] = [];
