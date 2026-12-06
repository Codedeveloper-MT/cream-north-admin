update public.customer_bookings
set status = case lower(trim(status))
  when 'approved' then 'waiting_call'
  when 'rejected' then 'cancelled'
end
where lower(trim(status)) in ('approved', 'rejected');
