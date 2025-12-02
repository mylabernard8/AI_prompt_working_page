# server.rb
# Simple Sinatra server to serve the static client files and store boards as JSON files.
#
# Install:
#   gem install sinatra json
#
# Run:
#   ruby server.rb
#
# This will serve files on http://localhost:4567

require 'sinatra'
require 'json'
require 'fileutils'
require 'securerandom'
set :public_folder, File.dirname(__FILE__)
set :bind, '0.0.0.0'

BOARDS_DIR = File.join(File.dirname(__FILE__), 'boards')
FileUtils.mkdir_p(BOARDS_DIR)

helpers do
  def board_path(id)
    File.join(BOARDS_DIR, "#{id}.json")
  end
end

# List boards (metadata)
get '/boards' do
  content_type :json
  boards = Dir.glob(File.join(BOARDS_DIR, '*.json')).map do |f|
    data = JSON.parse(File.read(f)) rescue {}
    id = File.basename(f, '.json')
    {
      id: id,
      name: data['name'],
      createdAt: data['createdAt'] || File.mtime(f).iso8601,
      items_count: (data['items'] || []).length
    }
  end
  boards.to_json
end

# Get a single board
get '/boards/:id' do |id|
  path = board_path(id)
  unless File.exist?(path)
    halt 404, {error: 'not found'}.to_json
  end
  content_type :json
  File.read(path)
end

# Save board (create)
post '/boards' do
  body = request.body.read
  begin
    payload = JSON.parse(body)
  rescue
    halt 400, {error: 'invalid json'}.to_json
  end
  id = SecureRandom.hex(10)
  payload['createdAt'] ||= Time.now.utc.iso8601
  File.open(board_path(id), 'w') { |f| f.write(JSON.pretty_generate(payload)) }
  status 201
  content_type :json
  { id: id }.to_json
end

# Delete board
delete '/boards/:id' do |id|
  path = board_path(id)
  if File.exist?(path)
    File.delete(path)
    status 204
  else
    halt 404, {error: 'not found'}.to_json
  end
end

# Serve index.html for root
get '/' do
  send_file File.join(settings.public_folder, 'index.html')
end
