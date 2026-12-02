struct EntryPointParams_std140_0
{
    @align(16) intensity_0 : f32,
};

@binding(0) @group(0) var<uniform> entryPointParams_0 : EntryPointParams_std140_0;
@binding(1) @group(0) var entryPointParams_original_0 : texture_2d<f32>;

@binding(2) @group(0) var entryPointParams_output_0 : texture_storage_2d<rgba16float, write>;

fn is_outside_texture_0( gid_0 : vec2<u32>,  original_0 : texture_2d<f32>) -> bool
{
    var w_0 : f32;
    var h_0 : f32;
    {var dim = textureDimensions((original_0));((w_0)) = f32(dim.x);((h_0)) = f32(dim.y);};
    var _S1 : bool;
    if(f32(gid_0.x) >= w_0)
    {
        _S1 = true;
    }
    else
    {
        _S1 = f32(gid_0.y) >= h_0;
    }
    return _S1;
}

fn luma_0( color_0 : vec3<f32>) -> f32
{
    return saturate(dot(color_0, vec3<f32>(20.0f, 40.0f, 1.0f) / vec3<f32>(61.0f)));
}

fn min_channel_0( color_1 : vec3<f32>) -> f32
{
    return min(color_1.x, min(color_1.y, color_1.z));
}

fn max_channel_0( color_2 : vec3<f32>) -> f32
{
    return max(color_2.x, max(color_2.y, color_2.z));
}

fn clamp_to_original_range_0( adjusted_0 : vec3<f32>,  original_1 : vec3<f32>) -> vec3<f32>
{
    return clamp(adjusted_0, vec3<f32>(min(0.0f, min_channel_0(original_1))), vec3<f32>(max(1.0f, max_channel_0(original_1))));
}

@compute
@workgroup_size(16, 16, 1)
fn highlights(@builtin(global_invocation_id) gid_1 : vec3<u32>)
{
    var gid_2 : vec2<u32> = gid_1.xy;
    if(is_outside_texture_0(gid_2, entryPointParams_original_0))
    {
        return;
    }
    var _S2 : vec3<i32> = vec3<i32>(vec3<u32>(gid_2, u32(0)));
    var _S3 : vec4<f32> = (textureLoad((entryPointParams_original_0), ((_S2)).xy, ((_S2)).z));
    var _S4 : vec3<f32> = _S3.xyz;
    var origLuma_0 : f32 = luma_0(_S4);
    textureStore((entryPointParams_output_0), (gid_2), (vec4<f32>(clamp_to_original_range_0(_S4 + vec3<f32>((entryPointParams_0.intensity_0 * 2.40000009536743164f * pow(origLuma_0, 6.0f) * (1.0f - origLuma_0))), _S4), _S3.w)));
    return;
}

